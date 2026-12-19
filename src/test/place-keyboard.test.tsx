import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-19): partner name/city, payout account/bank
// name, and franchise city/area/landmark fields relied on the phone
// keyboard's sentence setting, so only the first word was capitalised
// ("shivaji nagar" stayed half-lowercase) and the owner had to fix
// each word by hand. autoCapitalize="words" asks the keyboard to
// capitalise every word.
describe("place and person name fields capitalise each word on phone", () => {
  it.each([
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="partner-name"'],
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="partner-city"'],
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="payout-account-name"'],
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="payout-bank-name"'],
    ["src/routes/_authenticated/onboarding.tsx", 'id="ob-fr-city"'],
    ["src/routes/_authenticated/onboarding.tsx", 'id="ob-out-area"'],
    ["src/routes/_authenticated/dashboard.franchise.tsx", 'id="franchise-city"'],
    ["src/routes/_authenticated/dashboard.franchise.tsx", 'id="outlet-area"'],
    ["src/routes/_authenticated/dashboard.franchise.tsx", 'id="outlet-landmark"'],
  ])("%s %s", (file, id) => {
    const src = read(file);
    const at = src.indexOf(id);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 600)).toContain('autoCapitalize="words"');
  });
});
