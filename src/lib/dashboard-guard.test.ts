import { describe, expect, it } from "vitest";
import { needsOnboardingRedirect, PARTNER_DASHBOARD_PATH } from "@/lib/dashboard-guard";

describe("dashboard onboarding guard", () => {
  it("never redirects owners who have claimed a shop link", () => {
    expect(needsOnboardingRedirect("priya", "/dashboard")).toBe(false);
    expect(needsOnboardingRedirect("priya", "/dashboard/products")).toBe(false);
    expect(needsOnboardingRedirect("priya", PARTNER_DASHBOARD_PATH)).toBe(false);
  });

  it("sends fresh accounts (no shop link yet) to onboarding on shop screens", () => {
    expect(needsOnboardingRedirect(null, "/dashboard")).toBe(true);
    expect(needsOnboardingRedirect(null, "/dashboard/products")).toBe(true);
    expect(needsOnboardingRedirect(null, "/dashboard/store")).toBe(true);
    expect(needsOnboardingRedirect(undefined, "/dashboard/more")).toBe(true);
    expect(needsOnboardingRedirect("", "/dashboard/qr")).toBe(true);
  });

  it("lets fresh accounts reach the partner page without onboarding", () => {
    expect(needsOnboardingRedirect(null, PARTNER_DASHBOARD_PATH)).toBe(false);
    expect(needsOnboardingRedirect(undefined, PARTNER_DASHBOARD_PATH)).toBe(false);
    expect(needsOnboardingRedirect("", PARTNER_DASHBOARD_PATH)).toBe(false);
  });

  it("tolerates a trailing slash on the partner path", () => {
    expect(needsOnboardingRedirect(null, "/dashboard/partner/")).toBe(false);
  });
});
