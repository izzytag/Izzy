/**
 * PostHog product analytics (preview, 2026-12-17).
 * Lazy: script loads after idle, only when VITE_POSTHOG_KEY is set.
 * No key = complete no-op. No PII: props are allowlisted primitives,
 * autocapture off, session recording off, inputs masked if ever on.
 */
export type IzzyEvent =
  | "$pageview" | "signup" | "onboarding_choice"
  | "menu_photo_start" | "menu_photo_draft" | "menu_photo_publish"
  | "add_dish" | "qr_share" | "preview_look_save"
  | "checkout_start" | "payment_success";

const BLOCKED = /email|password|phone|whatsapp|name|url|upi|token|signature|payment_id|username/i;
export function sanitizeProps(props: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (BLOCKED.test(k)) continue;
    if (typeof v === "number" || typeof v === "boolean") out[k] = v;
    else if (typeof v === "string" && v.length <= 40 && !v.includes("@")) out[k] = v;
  }
  return out;
}
/** Dynamic segments (usernames, ids) never leave the browser. */
export function sanitizePath(pathname: string): string {
  const known = ["/", "/pricing", "/partners", "/auth", "/contact", "/privacy", "/terms"];
  if (known.includes(pathname)) return pathname;
  if (pathname.startsWith("/dashboard")) return pathname.split("/").slice(0, 3).join("/");
  if (pathname.startsWith("/guides")) return "/guides";
  if (pathname.startsWith("/demo")) return "/demo";
  if (pathname.startsWith("/admin")) return "/admin";
  if (pathname.startsWith("/join")) return "/join";
  return "/public-page";
}

type PH = { init: (k: string, o: Record<string, unknown>) => void; capture: (e: string, p?: object) => void };
let started = false;
const queue: Array<[string, Record<string, string | number | boolean>]> = [];

function keyHost() {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return { key: env.VITE_POSTHOG_KEY?.trim(), host: (env.VITE_POSTHOG_HOST?.trim() || "https://us.i.posthog.com").replace(/\/$/, "") };
}
export function posthogConfigured() { return Boolean(keyHost().key); }

function load() {
  if (started || typeof window === "undefined") return;
  const { key, host } = keyHost();
  if (!key) return;
  started = true;
  const start = () => {
    const s = document.createElement("script");
    s.async = true;
    s.src = `${host}/static/array.js`;
    s.onload = () => {
      const ph = (window as unknown as { posthog?: PH }).posthog;
      if (!ph) return;
      ph.init(key, {
        api_host: host,
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        session_recording: { maskAllInputs: true },
        person_profiles: "identified_only",
        persistence: "localStorage",
      });
      for (const [e, p] of queue.splice(0)) ph.capture(e, p);
    };
    s.onerror = () => { queue.length = 0; };
    document.head.appendChild(s);
  };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (ric) ric(start); else window.setTimeout(start, 1500);
}

export function track(event: IzzyEvent, props: Record<string, unknown> = {}) {
  if (typeof window === "undefined" || !posthogConfigured()) return;
  const clean = sanitizeProps(props);
  const ph = (window as unknown as { posthog?: PH & { __loaded?: boolean } }).posthog;
  if (ph?.__loaded) ph.capture(event, clean);
  else { if (queue.length < 50) queue.push([event, clean]); load(); }
}
export function trackPageview(pathname: string) {
  track("$pageview", { path: sanitizePath(pathname) });
}
