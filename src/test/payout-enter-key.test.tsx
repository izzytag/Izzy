import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): partner payout fields showed a generic
// return key, so partners tapped each next field by hand.
// Account name/number/IFSC/bank now show Next; UPI (last) shows Done.
describe("partner payout fields show Next and Done keys", () => {
  const src = readFileSync("src/routes/_authenticated/dashboard.partner.tsx", "utf8");
  it.each(["payout-account-name", "payout-account-number", "payout-ifsc", "payout-bank-name"])(
    "%s uses enterKeyHint next",
    (id) => {
      const at = src.indexOf(`id="${id}"`);
      expect(at).toBeGreaterThan(-1);
      expect(src.slice(at, at + 200)).toContain('enterKeyHint="next"');
    },
  );
  it("payout-upi uses enterKeyHint done", () => {
    const at = src.indexOf('id="payout-upi"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 200)).toContain('enterKeyHint="done"');
  });
});
