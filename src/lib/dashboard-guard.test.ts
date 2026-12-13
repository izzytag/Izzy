import { describe, expect, it } from "vitest";
import {
  needsOnboardingRedirect,
  shouldLandOnFranchiseDashboard,
  FRANCHISE_DASHBOARD_PATH,
  PARTNER_DASHBOARD_PATH,
} from "@/lib/dashboard-guard";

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

  it("lets fresh accounts reach the franchise page without onboarding", () => {
    expect(needsOnboardingRedirect(null, FRANCHISE_DASHBOARD_PATH)).toBe(false);
    expect(needsOnboardingRedirect(undefined, FRANCHISE_DASHBOARD_PATH)).toBe(false);
    expect(needsOnboardingRedirect("", "/dashboard/franchise/")).toBe(false);
  });

  it("lets a franchise owner without a username reach Preview, Menu and More", () => {
    // Head office may skip the menu link in onboarding; the
    // franchise tabs must not bounce back to onboarding
    // (Mukesh, 2026-12-13: Preview showed nothing).
    expect(needsOnboardingRedirect(null, "/dashboard/preview", true)).toBe(false);
    expect(needsOnboardingRedirect(null, "/dashboard/products", true)).toBe(false);
    expect(needsOnboardingRedirect(null, "/dashboard/more", true)).toBe(false);
    expect(needsOnboardingRedirect(null, "/dashboard", true)).toBe(false);
    // Without a franchise, the same paths still onboard first.
    expect(needsOnboardingRedirect(null, "/dashboard/preview", false)).toBe(true);
    expect(needsOnboardingRedirect(null, "/dashboard/preview")).toBe(true);
  });

  it("lets fresh accounts reach a franchise outlet page without onboarding", () => {
    expect(needsOnboardingRedirect(null, "/dashboard/franchise/outlet/out-1")).toBe(false);
    expect(needsOnboardingRedirect(undefined, "/dashboard/franchise/outlet/out-1")).toBe(false);
    // A lookalike path is not an exemption.
    expect(needsOnboardingRedirect(null, "/dashboard/franchise-outlet")).toBe(true);
  });
});

describe("franchise owner home", () => {
  it("a franchise owner landing on /dashboard goes to the franchise dashboard", () => {
    expect(shouldLandOnFranchiseDashboard("/dashboard", true)).toBe(true);
    expect(shouldLandOnFranchiseDashboard("/dashboard/", true)).toBe(true);
  });

  it("a franchise owner on any other dashboard page is not bounced", () => {
    expect(shouldLandOnFranchiseDashboard("/dashboard/products", true)).toBe(false);
    expect(shouldLandOnFranchiseDashboard("/dashboard/franchise", true)).toBe(false);
    expect(shouldLandOnFranchiseDashboard("/dashboard/more", true)).toBe(false);
  });

  it("single-restaurant and shop owners always see their normal dashboard", () => {
    expect(shouldLandOnFranchiseDashboard("/dashboard", false)).toBe(false);
    expect(shouldLandOnFranchiseDashboard("/dashboard/", false)).toBe(false);
    expect(shouldLandOnFranchiseDashboard("/dashboard/products", false)).toBe(false);
  });
});
