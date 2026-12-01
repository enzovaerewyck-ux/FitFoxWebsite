"use client";

import { CONSENT_OPEN_EVENT, pixelEnabled } from "@/lib/metaPixel";

/** Footer link that reopens the cookie banner, so visitors can change their choice. */
export function CookieSettingsLink({ className = "" }: { className?: string }) {
  if (!pixelEnabled) return null;
  return (
    <li>
      <button type="button" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))} className={className}>
        Cookie settings
      </button>
    </li>
  );
}
