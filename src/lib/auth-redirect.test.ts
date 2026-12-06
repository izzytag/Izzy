import { beforeEach, describe, expect, it } from "vitest";
import {
  authReturnPath,
  clearPartnerIntent,
  hasPartnerIntent,
  postAuthDestination,
  rememberPartnerIntent,
} from "@/lib/auth-redirect";
import { needsOnboardingRedirect } from "@/lib/dashboard-guard";

describe("post-auth destination (partner landing)", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("sends partner signups to the partner page when the redirect param is present", () => {
    expect(postAuthDestination("partner")).toBe("/dashboard/partner");
  });

  it("keeps normal seller sign-in going to the dashboard", () => {
    expect(postAuthDestination(undefined)).toBe("/dashboard");
  });

  // The reported bug: partner intent was carried ONLY in the
  // ?redirect=partner query param. When that param is lost on the
  // way back (Supabase OAuth/email redirect not preserving the
  // query string, or the _authenticated beforeLoad bouncing to a
  // bare /auth), the destination fell back to /dashboard and the
  // onboarding guard sent fresh accounts to onboarding.
  it("still lands on the partner page when the param is lost but intent was remembered", () => {
    rememberPartnerIntent();
    expect(postAuthDestination(undefined)).toBe("/dashboard/partner");
  });

  it("remembers, reports and clears partner intent", () => {
    expect(hasPartnerIntent()).toBe(false);
    rememberPartnerIntent();
    expect(hasPartnerIntent()).toBe(true);
    clearPartnerIntent();
    expect(hasPartnerIntent()).toBe(false);
    expect(postAuthDestination(undefined)).toBe("/dashboard");
  });

  it("keeps the partner param on auth return URLs while intent is remembered", () => {
    expect(authReturnPath(undefined)).toBe("/auth");
    expect(authReturnPath("partner")).toBe("/auth?redirect=partner");
    rememberPartnerIntent();
    expect(authReturnPath(undefined)).toBe("/auth?redirect=partner");
  });

  it("fresh partner account reaches the partner page end to end, even with the param lost", () => {
    rememberPartnerIntent();
    const destination = postAuthDestination(undefined);
    // No username yet — the guard must let this destination render.
    expect(needsOnboardingRedirect(null, destination)).toBe(false);
  });

  it("fresh seller account still goes through onboarding", () => {
    const destination = postAuthDestination(undefined);
    expect(needsOnboardingRedirect(null, destination)).toBe(true);
  });
});

describe("signed-out bounce target (partner context kept)", () => {
  it("sends signed-out /dashboard/partner visits to /auth?redirect=partner", async () => {
    const { signedOutRedirectForPath } = await import("@/lib/auth-redirect");
    expect(signedOutRedirectForPath("/dashboard/partner")).toEqual({
      to: "/auth",
      search: { redirect: "partner" },
    });
    expect(signedOutRedirectForPath("/dashboard/partner/")).toEqual({
      to: "/auth",
      search: { redirect: "partner" },
    });
  });

  it("keeps every other dashboard route on bare /auth, as today", async () => {
    const { signedOutRedirectForPath } = await import("@/lib/auth-redirect");
    expect(signedOutRedirectForPath("/dashboard")).toEqual({ to: "/auth", search: { redirect: undefined } });
    expect(signedOutRedirectForPath("/dashboard/products")).toEqual({ to: "/auth", search: { redirect: undefined } });
    expect(signedOutRedirectForPath("/onboarding")).toEqual({ to: "/auth", search: { redirect: undefined } });
  });

  it("partner bounce + remembered intent lands back on the partner page after sign-in", async () => {
    const { signedOutRedirectForPath } = await import("@/lib/auth-redirect");
    window.sessionStorage.clear();
    // The route guard remembers intent before bouncing…
    rememberPartnerIntent();
    expect(signedOutRedirectForPath("/dashboard/partner").search.redirect).toBe("partner");
    // …so even if the param is later dropped, sign-in lands right.
    expect(postAuthDestination(undefined)).toBe("/dashboard/partner");
  });
});
