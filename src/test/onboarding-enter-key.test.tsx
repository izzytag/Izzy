import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): onboarding business-name and WhatsApp
// fields showed a generic return key, so owners tapped the next
// field / Continue by hand. Name now shows Next; WhatsApp (last
// field on its step) shows Go.
describe("onboarding fields show Next and Go keys", () => {
  const src = readFileSync("src/routes/_authenticated/onboarding.tsx", "utf8");
  it("ob-name uses enterKeyHint next", () => {
    const at = src.indexOf('id="ob-name"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toContain('enterKeyHint="next"');
  });
  it("ob-wa uses enterKeyHint go", () => {
    const at = src.indexOf('id="ob-wa"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toContain('enterKeyHint="go"');
  });
});
