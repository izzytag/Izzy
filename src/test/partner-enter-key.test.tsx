import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): partner application name, city and WhatsApp
// fields showed a generic return key, so applicants tapped each next
// field by hand, and the reach box did not capitalise sentences.
// Name/city/WhatsApp now show Next; reach capitalises sentences.
describe("partner application fields show Next key", () => {
  const src = readFileSync("src/routes/_authenticated/dashboard.partner.tsx", "utf8");
  it.each(["partner-name", "partner-city", "partner-whatsapp"])("%s uses enterKeyHint next", (id) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 360)).toContain('enterKeyHint="next"');
  });
  it("partner-reach capitalises sentences", () => {
    const at = src.indexOf('id="partner-reach"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 360)).toContain('autoCapitalize="sentences"');
  });
});
