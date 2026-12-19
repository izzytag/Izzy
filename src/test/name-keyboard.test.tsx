import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-19): business, outlet and dish name fields
// relied on the phone keyboard's sentence setting, so only the first
// word was capitalised ("spice route" stayed half-lowercase) and the
// owner had to fix each word by hand. autoCapitalize="words" asks
// the keyboard to capitalise every word of the name.
describe("name fields capitalise each word on phone", () => {
  it.each([
    ["src/components/DashboardProfile.tsx", 'id="profile-business-name"'],
    ["src/components/ProductFormPopup.tsx", 'id="product-name"'],
    ["src/routes/_authenticated/onboarding.tsx", 'id="ob-name"'],
    ["src/routes/_authenticated/dashboard.franchise.tsx", 'id="franchise-name"'],
  ])("%s", (file, id) => {
    const src = read(file);
    const at = src.indexOf(id);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 600)).toContain('autoCapitalize="words"');
  });

  it("both outlet name fields capitalise each word", () => {
    const src = read("src/routes/_authenticated/dashboard.franchise.tsx");
    const fields = src.match(/id="outlet-name"[\s\S]{0,400}?autoCapitalize="words"/g);
    expect(fields).toHaveLength(2);
  });
});
