import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): social username/link fields let the phone
// keyboard auto-capitalise and autocorrect the handle, so a typed
// username could stop matching the real account. Turn both off and
// open the URL keyboard.
describe("social link fields do not auto-capitalise on phone", () => {
  it("appearance social inputs", () => {
    const src = readFileSync("src/routes/_authenticated/dashboard.appearance.tsx", "utf8");
    const at = src.indexOf('placeholder="username or full link"');
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 400);
    expect(field).toContain('autoCapitalize="none"');
    expect(field).toContain('autoCorrect="off"');
    expect(field).toContain("spellCheck={false}");
    expect(field).toContain('inputMode="url"');
  });
});
