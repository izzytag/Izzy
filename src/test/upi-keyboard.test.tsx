import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): UPI ID fields let the phone keyboard
// auto-capitalise and autocorrect the ID (name@okaxis), and the IFSC
// field could be autocorrected into a wrong code. Turn both off;
// UPI opens the email keyboard so @ is on the main pad.
describe("payment ID fields do not auto-capitalise on phone", () => {
  it.each([
    ["src/routes/_authenticated/dashboard.appearance.tsx", 'placeholder="yourname@okaxis"'],
    ["src/routes/_authenticated/dashboard.partner.tsx", 'id="payout-upi"'],
  ])("UPI %s", (file, marker) => {
    const src = read(file);
    const at = src.indexOf(marker);
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 600);
    expect(field).toContain('autoCapitalize="none"');
    expect(field).toContain('autoCorrect="off"');
    expect(field).toContain('inputMode="email"');
  });

  it("IFSC field is not autocorrected", () => {
    const src = read("src/routes/_authenticated/dashboard.partner.tsx");
    const at = src.indexOf('id="payout-ifsc"');
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 600);
    expect(field).toContain('autoCapitalize="characters"');
    expect(field).toContain('autoCorrect="off"');
    expect(field).toContain("spellCheck={false}");
  });
});
