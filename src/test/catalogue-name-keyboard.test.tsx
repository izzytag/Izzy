import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-19): dish/product name and category fields in
// bulk add, the catalogue editor and the menu-photo review relied on
// the phone keyboard's sentence setting, so only the first word was
// capitalised ("paneer tikka" stayed half-lowercase) and the owner
// had to fix each word by hand. autoCapitalize="words" asks the
// keyboard to capitalise every word, matching the single-item form.
describe("catalogue name and category fields capitalise each word on phone", () => {
  it.each([
    ["src/components/BulkCatalogue.tsx", "id={`bulk-title-${group.id}`}"],
    ["src/components/BulkCatalogue.tsx", 'aria-label="Or type your own category"'],
    ["src/components/CatalogueEditor.tsx", 'aria-label="Add your own category"'],
    ["src/components/CatalogueEditor.tsx", "id={`${uid}-option-label`}"],
    ["src/components/CatalogueEditor.tsx", 'aria-label="Add your own choice"'],
    ["src/components/MenuPhotoPopup.tsx", "id={`menu-photo-title-${i}`}"],
    ["src/components/MenuPhotoPopup.tsx", "id={`menu-photo-category-${i}`}"],
  ])("%s %s", (file, marker) => {
    const src = read(file);
    const at = src.indexOf(marker);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 600)).toContain('autoCapitalize="words"');
  });
});
