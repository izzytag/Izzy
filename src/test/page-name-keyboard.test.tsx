import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): outlet page names are lowercase links
// (izzytag.shop/shivaji_nagar), but the phone keyboard auto-capitalised
// the first letter and autocorrected the field, so what the owner saw
// typed did not match the link that gets created. Turn both off.
describe("page name fields do not auto-capitalise on phone", () => {
  it("onboarding outlet page name", () => {
    expect(read("src/routes/_authenticated/onboarding.tsx")).toMatch(
      /id="ob-out-username"[\s\S]{0,1000}?autoCapitalize="none"[\s\S]{0,120}?autoCorrect="off"/,
    );
  });

  it("franchise add/link outlet page names", () => {
    const src = read("src/routes/_authenticated/dashboard.franchise.tsx");
    const fields = src.match(/id="outlet-username"[\s\S]{0,1000}?autoCapitalize="none"[\s\S]{0,120}?autoCorrect="off"/g);
    expect(fields).toHaveLength(2);
  });
});
