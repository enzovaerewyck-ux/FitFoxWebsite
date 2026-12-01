"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CONSENT_OPEN_EVENT, getConsent, initPixel, pixelEnabled, setConsent } from "@/lib/metaPixel";

/**
 * Small cookie banner. Only exists when a Meta Pixel ID is configured.
 * Nothing is tracked until the visitor taps "Accept". "Decline" is just as easy (GDPR).
 */
export function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!pixelEnabled) return;
    const c = getConsent();
    if (c === "granted") initPixel();
    if (c === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.consentOpen = open ? "true" : "false";
    window.dispatchEvent(new CustomEvent("ff-consent-visibility", { detail: open }));
  }, [open]);

  const choose = (v: "granted" | "denied") => {
    setConsent(v);
    setOpen(false);
  };

  if (!pixelEnabled) return null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-labelledby="consent-title"
          aria-describedby="consent-text"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-3 z-[60] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:max-w-[400px]"
        >
          <div className="rounded-[var(--radius-lg)] border border-line bg-paper p-5 shadow-[var(--shadow-float)]">
            <p id="consent-title" className="font-display text-xl">
              A cookie? <span className="italic text-fox-ink">Only if you like.</span>
            </p>
            <p id="consent-text" className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              With your OK we use Meta&rsquo;s pixel to see which ads bring people here and to show you fewer irrelevant ones. No
              OK, no tracking. You can change your mind any time via &ldquo;Cookie settings&rdquo; at the bottom of the page.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => choose("denied")}
                className="min-h-11 flex-1 rounded-full border border-line bg-cream px-4 text-sm font-semibold text-ink transition-colors hover:border-ink/40"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => choose("granted")}
                className="min-h-11 flex-1 rounded-full bg-night px-4 text-sm font-semibold text-on-night transition-transform hover:-translate-y-0.5"
              >
                Accept
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
