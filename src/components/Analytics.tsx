import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import {
  initGa,
  isGaOptedOut,
  readGaConsent,
  trackPageView,
  updateGaConsent,
  type GaConsent,
} from "@/lib/analytics";

/**
 * Google Analytics wiring: loads the tag on production hostnames, sends a
 * page view on every route change (Izzy navigates without full reloads),
 * and shows the cookie consent banner until the visitor makes a choice.
 * The banner also renders on preview hosts so its look can be checked
 * there; the tag itself only ever loads on izzytag.shop.
 */
export function Analytics() {
  const locationKey = useRouterState({
    select: (s) => `${s.location.pathname}${s.location.searchStr}`,
  });
  const [gaActive, setGaActive] = useState(false);
  const [choice, setChoice] = useState<GaConsent | null>(null);
  const [optedOut, setOptedOut] = useState(true);
  const lastTracked = useRef<string | null>(null);

  useEffect(() => {
    setGaActive(initGa());
    setChoice(readGaConsent(window.localStorage));
    setOptedOut(isGaOptedOut(window.localStorage));
  }, []);

  useEffect(() => {
    if (!gaActive) return;
    if (lastTracked.current === locationKey) return;
    lastTracked.current = locationKey;
    const url = new URL(locationKey, window.location.origin);
    trackPageView(url.pathname, url.search);
  }, [gaActive, locationKey]);

  if (optedOut || choice !== null) return null;

  const choose = (consent: GaConsent) => {
    updateGaConsent(consent);
    setChoice(consent);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background shadow-[0_-4px_24px_rgba(0,0,0,0.08)]">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm leading-relaxed text-foreground">
          We use Google Analytics to understand how visitors use izzy. Analytics cookies stay off
          unless you accept. See our{" "}
          <Link to="/privacy" className="font-semibold underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("denied")}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-input bg-background px-5 text-sm font-semibold text-foreground"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose("granted")}
            className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
