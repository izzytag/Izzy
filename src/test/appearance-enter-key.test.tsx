import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): Appearance brand-colour hex, UPI and
// social-link fields showed a generic return key, so owners tapped
// each next field by hand. Hex and UPI now show Next; social links
// show Next, with Done on the last one before Save changes.
describe("appearance fields show Next and Done keys", () => {
  const src = readFileSync(
    "src/routes/_authenticated/dashboard.appearance.tsx",
    "utf8",
  );
  it("hex field uses enterKeyHint next", () => {
    const at = src.indexOf("hex code`}");
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 500)).toContain('enterKeyHint="next"');
  });
  it("UPI field uses enterKeyHint next", () => {
    const at = src.indexOf('placeholder="yourname@okaxis"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toContain('enterKeyHint="next"');
  });
  it("social fields use next, done on the last", () => {
    const at = src.indexOf('placeholder="username or full link"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toContain(
      'enterKeyHint={i === arr.length - 1 ? "done" : "next"}',
    );
  });
});
