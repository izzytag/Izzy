import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): Add Dish / Add product name and price fields
// showed a generic return key, so owners tapped each next field by hand
// in the popup. Both now show Next, like login and Settings fields.
describe("add dish/product fields show Next key", () => {
  const src = readFileSync("src/components/ProductFormPopup.tsx", "utf8");
  it.each(["product-name", "product-price"])("%s uses enterKeyHint next", (id) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 320)).toContain('enterKeyHint="next"');
  });
});
