import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): WhatsApp number fields opened a generic
// text keyboard and offered no phone autofill, so owners typed the
// full number by hand. type="tel" + autoComplete lets the phone
// offer the owner's own number in one tap.
describe("WhatsApp number fields offer phone autofill", () => {
  it.each([
    ["src/routes/_authenticated/onboarding.tsx", 'id="ob-wa"', 'autoComplete="tel-national"'],
    ["src/components/BusinessDetails.tsx", 'id="shop-wa"', 'autoComplete="tel"'],
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="partner-whatsapp"', 'autoComplete="tel"'],
  ])("%s", (path, id, autoComplete) => {
    const src = readFileSync(path, "utf8");
    const at = src.indexOf(id);
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 400);
    expect(field).toContain('type="tel"');
    expect(field).toContain('inputMode="tel"');
    expect(field).toContain(autoComplete);
  });
});
