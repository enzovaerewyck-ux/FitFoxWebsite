import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

/**
 * Early-access signups → Google Sheet (via a Google Apps Script web app).
 * Env vars (set on Vercel → Project → Settings → Environment Variables):
 *   WAITLIST_SHEET_URL  the Apps Script "Web app" URL
 *   WAITLIST_SECRET     the same secret as in google-apps-script/Code.gs
 * The browser only ever talks to this route, so the sheet URL and secret stay private.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type MetaInfo = { eventId?: unknown; fbp?: unknown; fbc?: unknown; url?: unknown };
const str = (v: unknown, max = 500) => (typeof v === "string" && v.length <= max ? v : undefined);

/**
 * Meta Conversions API: sends the same "Lead" as the browser pixel, from the server (more reliable,
 * not blocked by ad blockers). Meta de-duplicates both via the shared event_id.
 * Only runs when the visitor accepted cookies (the browser then sends `meta`) and both env vars are set:
 *   NEXT_PUBLIC_META_PIXEL_ID  and  META_CAPI_TOKEN (Events Manager → Settings → Conversions API → Generate access token)
 */
async function sendMetaLead(req: Request, email: string, meta: MetaInfo) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_TOKEN;
  if (!pixelId || !token) return;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const event = {
    event_name: "Lead",
    event_time: Math.floor(Date.now() / 1000),
    event_id: str(meta.eventId, 100),
    action_source: "website",
    event_source_url: str(meta.url, 1000),
    user_data: {
      em: [createHash("sha256").update(email).digest("hex")],
      client_ip_address: ip,
      client_user_agent: req.headers.get("user-agent") ?? undefined,
      fbp: str(meta.fbp, 200),
      fbc: str(meta.fbc, 300),
    },
    custom_data: { content_name: "Waitlist" },
  };
  const body: Record<string, unknown> = { data: [event] };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) console.error("[meta-capi]", res.status, await res.text().catch(() => ""));
  } catch (err) {
    console.error("[meta-capi]", err);
  }
}

export async function POST(req: Request) {
  let body: { email?: unknown; website?: unknown; consent?: unknown; source?: unknown; meta?: MetaInfo };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Honeypot: real people never fill the hidden "website" field. Pretend success for bots.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 254) {
    return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 400 });
  }

  const url = process.env.WAITLIST_SHEET_URL;
  const secret = process.env.WAITLIST_SECRET;
  if (!url || !secret) {
    console.error("[waitlist] WAITLIST_SHEET_URL or WAITLIST_SECRET is not set");
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      // text/plain keeps Apps Script happy; it follows Google's redirect to the result.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        secret,
        email,
        source: typeof body.source === "string" ? body.source : "website",
        consent: typeof body.consent === "string" ? body.consent : "",
      }),
      redirect: "follow",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null;
    if (!res.ok || !data?.ok) throw new Error(`sheet responded ${res.status}`);
    // New signups only (not duplicates), and only with cookie consent.
    if (body.meta && typeof body.meta === "object" && !(data as { duplicate?: boolean }).duplicate) {
      await sendMetaLead(req, email, body.meta);
    }
    return NextResponse.json({ ok: true, duplicate: Boolean((data as { duplicate?: boolean }).duplicate) });
  } catch (err) {
    console.error("[waitlist]", err);
    return NextResponse.json({ ok: false, error: "upstream" }, { status: 502 });
  }
}
