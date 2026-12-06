/**
 * Dashboard onboarding guard (2026-12-06 partner landing fix).
 *
 * Every shop screen under /dashboard needs a claimed shop link
 * (profiles.username), so owners without one are sent through
 * onboarding first. The one exception is the partner page:
 * becoming an Izzy Partner must not require setting up a shop
 * first — a fresh account arriving from /partners (via
 * /auth?redirect=partner) lands on /dashboard/partner directly
 * and can apply straight away.
 */
export const PARTNER_DASHBOARD_PATH = "/dashboard/partner";

/**
 * True when a signed-in owner must be sent to onboarding before
 * the dashboard screen at `pathname` may render. Owners who have
 * claimed a shop link are never redirected; owners without one
 * are redirected everywhere under /dashboard except the partner
 * page.
 */
export function needsOnboardingRedirect(
  username: string | null | undefined,
  pathname: string,
): boolean {
  if (username) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return path !== PARTNER_DASHBOARD_PATH;
}
