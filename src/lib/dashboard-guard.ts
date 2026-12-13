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
export const FRANCHISE_DASHBOARD_PATH = "/dashboard/franchise";

/**
 * A franchise owner lands on their franchise dashboard, not the
 * regular shop home. Login lands on /dashboard, and the home tab
 * points there too — so when the signed-in owner owns a
 * franchise, the dashboard home sends them to /dashboard/franchise
 * instead. Single-restaurant and shop owners are untouched: they
 * have no franchise, so they always see their normal dashboard.
 * Only the exact home path redirects — deep links such as
 * /dashboard/products keep working for everyone.
 */
export function shouldLandOnFranchiseDashboard(pathname: string, hasFranchise: boolean): boolean {
  if (!hasFranchise) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  return path === "/dashboard";
}

/**
 * True when a signed-in owner must be sent to onboarding before
 * the dashboard screen at `pathname` may render. Owners who have
 * claimed a shop link are never redirected; owners without one
 * are redirected everywhere under /dashboard except the partner
 * and franchise pages — running a franchise must not require
 * setting up a shop first, just like becoming a partner.
 */
export function needsOnboardingRedirect(
  username: string | null | undefined,
  pathname: string,
  hasFranchise = false,
): boolean {
  if (username) return false;
  // A franchise head office may have skipped claiming a menu
  // link in onboarding (Skip is allowed) — it still owns the
  // brand and must reach every franchise tab (Home, Menu,
  // Preview, More). Without this, Preview/Menu/More bounced
  // straight back to onboarding and showed nothing
  // (Mukesh, 2026-12-13).
  if (hasFranchise) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  // The franchise home AND every page under it (e.g. one
  // outlet's management view) are exempt — running a franchise
  // must not require setting up a shop first.
  const isFranchisePage =
    path === FRANCHISE_DASHBOARD_PATH || path.startsWith(`${FRANCHISE_DASHBOARD_PATH}/`);
  return path !== PARTNER_DASHBOARD_PATH && !isFranchisePage;
}
