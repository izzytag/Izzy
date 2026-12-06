/**
 * Post-auth destination + partner intent (2026-12-06 partner
 * landing fix, second pass).
 *
 * The /partners page sends people to /auth?redirect=partner so
 * they land on /dashboard/partner after signing up or in. That
 * query param alone is fragile: a Supabase OAuth/email redirect
 * may not preserve it, and the _authenticated beforeLoad bounce
 * goes to a bare /auth. When the param was lost, the destination
 * fell back to /dashboard and fresh accounts were sent through
 * shop onboarding instead of the partner page.
 *
 * So partner intent is ALSO remembered in sessionStorage when
 * the auth page sees redirect=partner. The destination honours
 * either signal; the flag is cleared once the partner page is
 * reached (dashboard.partner.tsx), and sessionStorage dies with
 * the tab either way — a later normal sign-in is unaffected.
 */

const PARTNER_INTENT_KEY = "izzy:partner-intent";

function sessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* private mode etc. — the query param still carries intent */
  }
}

function sessionRemove(key: string) {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Remember that this browser session is heading for the partner page. */
export function rememberPartnerIntent() {
  sessionSet(PARTNER_INTENT_KEY, "1");
}

/** True when partner intent was remembered earlier in this session. */
export function hasPartnerIntent(): boolean {
  return sessionGet(PARTNER_INTENT_KEY) === "1";
}

/** Forget partner intent (called once the partner page is reached). */
export function clearPartnerIntent() {
  sessionRemove(PARTNER_INTENT_KEY);
}

/**
 * Where the auth page sends a signed-in user: the partner page
 * when they arrived via /partners (param present, or intent
 * remembered from an earlier visit in this session), otherwise
 * the normal dashboard.
 */
export function postAuthDestination(redirect: "partner" | undefined): string {
  return redirect === "partner" || hasPartnerIntent() ? "/dashboard/partner" : "/dashboard";
}

/**
 * Path Supabase should return to after OAuth/email round-trips.
 * Keeps ?redirect=partner while partner intent is live, so the
 * param is re-attached even if an earlier hop dropped it.
 */
export function authReturnPath(redirect: "partner" | undefined): string {
  return postAuthDestination(redirect) === "/dashboard/partner" ? "/auth?redirect=partner" : "/auth";
}

/**
 * Where the _authenticated route sends a signed-out visitor
 * (2026-12-06 polish fix). The partner dashboard keeps its
 * context — /auth?redirect=partner, so after sign-in the user
 * lands back on /dashboard/partner. Every other dashboard route
 * keeps today's behaviour (bare /auth → /dashboard).
 */
export type SignedOutRedirect =
  | { to: "/auth"; search: { redirect: "partner" } }
  | { to: "/auth"; search: { redirect: undefined } };

export function signedOutRedirectForPath(pathname: string): SignedOutRedirect {
  const path = pathname.replace(/\/$/, "") || "/";
  if (path === "/dashboard/partner") return { to: "/auth", search: { redirect: "partner" } };
  return { to: "/auth", search: { redirect: undefined } };
}
