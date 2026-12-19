import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): brand-colour hex fields let the phone
// keyboard autocorrect a code like #1E2330 into a word. Turn
// autocorrect/spellcheck off and capitalise letters for hex digits.
describe("hex colour fields do not autocorrect on phone", () => {
  it.each([
    "src/routes/_authenticated/dashboard.appearance.tsx",
    "src/components/FranchiseOutletView.tsx",
  ])("%s", (path) => {
    const src = readFileSync(path, "utf8");
    const at = src.indexOf('placeholder="#1E2330"');
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 400);
    expect(field).toContain('autoCapitalize="characters"');
    expect(field).toContain('autoCorrect="off"');
    expect(field).toContain("spellCheck={false}");
    expect(field).toContain('autoComplete="off"');
  });
});
