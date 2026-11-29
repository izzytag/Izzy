// Google Analytics 4 for izzytag.shop.
//
// The tag loads only on the production hostnames, so preview and local
// visits never pollute the data. Consent Mode v2: analytics storage stays
// denied until the visitor accepts the banner; advertising storage is
// always denied. No personal data (email, phone, WhatsApp number) is ever
// sent — page URLs carry only public shop names and campaign labels.

export const GA_MEASUREMENT_ID = "G-YRMFDCTCHX";

export const GA_HOSTS = ["izzytag.shop", "www.izzytag.shop"];

export const GA_CONSENT_KEY = "izzy_ga_consent";
export const GA_OPTOUT_KEY = "izzy_no_ga";

export type GaConsent = "granted" | "denied";

type StorageLike = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

export function isGaHost(hostname: string): boolean {
  return GA_HOSTS.includes(hostname.toLowerCase());
}

export function readGaConsent(storage: StorageLike): GaConsent | null {
  const value = storage.getItem(GA_CONSENT_KEY);
  return value === "granted" || value === "denied" ? value : null;
}

export function writeGaConsent(storage: StorageLike, consent: GaConsent): void {
  storage.setItem(GA_CONSENT_KEY, consent);
}

export function isGaOptedOut(storage: StorageLike): boolean {
  return storage.getItem(GA_OPTOUT_KEY) === "1";
}

/** Visiting any page with ?no_ga=1 opts this browser out permanently. */
export function hasOptOutParam(search: string): boolean {
  return new URLSearchParams(search).get("no_ga") === "1";
}

export function buildPageViewParams(origin: string, pathname: string, search: string) {
  return {
    page_location: `${origin}${pathname}${search}`,
    page_path: pathname,
  };
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaInitialised = false;

/**
 * Loads gtag.js on production hostnames only. Returns true when GA is
 * active in this browser. Safe to call more than once.
 */
export function initGa(): boolean {
  if (typeof window === "undefined") return false;

  if (hasOptOutParam(window.location.search)) {
    window.localStorage.setItem(GA_OPTOUT_KEY, "1");
    const url = new URL(window.location.href);
    url.searchParams.delete("no_ga");
    window.history.replaceState(null, "", url.toString());
  }

  if (!isGaHost(window.location.hostname)) return false;
  if (isGaOptedOut(window.localStorage)) return false;
  if (gaInitialised) return true;
  gaInitialised = true;

  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  const consent = readGaConsent(window.localStorage);
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: consent === "granted" ? "granted" : "denied",
  });
  window.gtag("js", new Date());
  // Page views are sent manually on every route change (see Analytics.tsx).
  window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
  return true;
}

export function updateGaConsent(consent: GaConsent): void {
  if (typeof window === "undefined") return;
  writeGaConsent(window.localStorage, consent);
  window.gtag?.("consent", "update", { analytics_storage: consent });
}

export function trackPageView(pathname: string, search: string): void {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("event", "page_view", {
    ...buildPageViewParams(window.location.origin, pathname, search),
    page_title: document.title,
  });
}
