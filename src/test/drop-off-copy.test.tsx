import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("drop-off copy (2026-12-19)", () => {
  it("free plan copy matches gating: upload unlimited, customers see first 5", () => {
    for (const f of [
      "src/components/PricingCards.tsx",
      "src/routes/pricing.tsx",
      "src/routes/index.tsx",
      "src/routes/_authenticated/onboarding.tsx",
      "src/routes/_authenticated/dashboard.upgrade.tsx",
      "src/routes/terms.tsx",
    ]) {
      const s = read(f);
      expect(s, f).not.toMatch(/up to 5 (items|dishes|products)/i);
      expect(s, f).toMatch(/first 5/);
    }
  });

  it("auth errors give a next step", () => {
    const s = read("src/routes/auth.tsx");
    expect(s).toContain("already has an Izzy account");
    expect(s).toContain("not confirmed yet");
    expect(s).toContain("Check your internet connection");
  });

  it("onboarding does not show database internals to owners", () => {
    expect(read("src/routes/_authenticated/onboarding.tsx")).not.toContain(
      "database update has not been applied",
    );
  });
});
