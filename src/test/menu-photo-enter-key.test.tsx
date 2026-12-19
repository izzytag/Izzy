import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): menu-photo review dish name, price and
// category fields showed a generic return key on phone, so owners
// tapped each next field by hand while checking the draft. All three
// now show Next (more fields and dishes follow in the review list).
describe("menu-photo review fields show Next key", () => {
  const src = readFileSync("src/components/MenuPhotoPopup.tsx", "utf8");
  it.each(["menu-photo-title-", "menu-photo-price-", "menu-photo-category-"])(
    "%s field shows Next",
    (id) => {
      const at = src.indexOf("id={`" + id);
      expect(at).toBeGreaterThan(-1);
      expect(src.slice(at, at + 120)).toContain('enterKeyHint="next"');
    },
  );
});
