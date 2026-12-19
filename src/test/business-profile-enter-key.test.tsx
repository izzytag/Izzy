import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): Profile name and Business details
// WhatsApp fields showed a generic return key on phone. Name now
// shows Next (Tag follows); WhatsApp is the last text field before
// Save, so it shows Done.
describe("profile and business fields show Next and Done keys", () => {
  it("profile name shows Next", () => {
    const src = readFileSync("src/components/DashboardProfile.tsx", "utf8");
    const at = src.indexOf('id="profile-business-name"');
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 120)).toContain('enterKeyHint="next"');
  });
  it("business WhatsApp number shows Done", () => {
    const src = readFileSync("src/components/BusinessDetails.tsx", "utf8");
    expect(src).toContain('id="shop-wa" enterKeyHint="done"');
  });
});
