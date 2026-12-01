/**
 * Meta (Facebook) Pixel — loaded ONLY after the visitor accepts marketing cookies (GDPR / ePrivacy).
 *
 * Setup: set NEXT_PUBLIC_META_PIXEL_ID in Vercel (Project → Settings → Environment Variables) and redeploy.
 * Without that variable nothing is loaded and the cookie banner is not shown.
 */

export const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
export const pixelEnabled = PIXEL_ID.length > 0;

const CONSENT_KEY = "ff-consent"; // "granted" | "denied"
export const CONSENT_EVENT = "ff-consent-change";
export const CONSENT_OPEN_EVENT = "ff-consent-open";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

export type Consent = "granted" | "denied" | null;

export function getConsent(): Consent {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(value: "granted" | "denied") {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* private mode — consent then only lasts for this page view */
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: value }));
  if (value === "granted") initPixel();
  else window.fbq?.("consent", "revoke");
}

export function hasConsent() {
  return pixelEnabled && getConsent() === "granted";
}

/** Injects Meta's standard base code once, then tracks the PageView. */
export function initPixel() {
  if (!pixelEnabled || typeof window === "undefined") return;
  if (window.fbq?.loaded) {
    window.fbq("consent", "grant");
    return;
  }
  const n: Fbq = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue!.push(args);
  } as Fbq;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  window.fbq = n;

  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);

  window.fbq("init", PIXEL_ID);
  window.fbq("track", "PageView");
}

/** Standard event (e.g. "Lead"). eventID lets Meta de-duplicate it against the server-side Conversions API event. */
export function trackEvent(name: string, params: Record<string, unknown> = {}, eventID?: string) {
  if (!hasConsent() || !window.fbq) return;
  window.fbq("track", name, params, eventID ? { eventID } : undefined);
}

/** Custom (non-standard) event, e.g. a CTA click. */
export function trackCustom(name: string, params: Record<string, unknown> = {}) {
  if (!hasConsent() || !window.fbq) return;
  window.fbq("trackCustom", name, params);
}

/** Meta's browser cookies, forwarded to the Conversions API to improve matching. */
export function metaCookies() {
  const get = (k: string) => document.cookie.split("; ").find((c) => c.startsWith(`${k}=`))?.split("=")[1];
  return { fbp: get("_fbp"), fbc: get("_fbc") };
}

export function newEventId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
