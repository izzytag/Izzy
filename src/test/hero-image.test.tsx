import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Mukesh picked image 1 only (2026-12-19): image-first homepage hero
// with phone menu + QR card + dish stickers. Images 2-4 not built.
const src = readFileSync("src/routes/index.tsx", "utf8");

describe("image-first homepage hero", () => {
  it("keeps the existing H1 and CTA routes", () => {
    expect(src).toContain("Your restaurant menu card, ready in 2 minutes.");
    expect(src).toContain('to="/auth"');
    expect(src).toContain('href="#examples"');
  });

  it("shows the phone menu with Menu live pill, QR card and dish stickers", () => {
    expect(src).toContain("HeroPhone");
    expect(src).toContain("Menu live");
    expect(src).toContain("Scan for menu");
    expect(src).toContain("https://izzytag.shop/demo/spice-route");
    expect(src).toContain("/examples/spice-paneer-tikka-800.webp");
    expect(src).toContain("/examples/spice-veg-biryani-800.webp");
  });

  it("has no mascot or fake ratings", () => {
    expect(src.toLowerCase()).not.toContain("mascot");
    expect(src).not.toMatch(/\b\d(\.\d)?\s*(stars?|rating)\b/i);
  });
});
