import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): the signed-in Support form subject field
// showed a generic return key, so owners tapped the message box by
// hand, and neither field capitalised sentences. Subject now shows
// Next and both fields capitalise sentences, like Contact.
describe("support form fields show the right phone keyboard action key", () => {
  it.each([
    ["support-subject", 'enterKeyHint="next"'],
    ["support-subject", 'autoCapitalize="sentences"'],
    ["support-message", 'autoCapitalize="sentences"'],
  ])("%s carries %s", (id, attr) => {
    const src = readFileSync("src/routes/_authenticated/dashboard.support.tsx", "utf8");
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 500)).toContain(attr);
  });
});
