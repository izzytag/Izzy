import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): price fields in Add Dish/product,
// Half/Full option prices and bulk add opened the full QWERTY
// keyboard, while menu-photo and franchise price fields already
// open the number pad. Match them so typing a price is less work.
describe("price fields open the number pad on phone", () => {
  it("add dish/product, option and bulk price inputs are numeric", () => {
    expect(read("src/components/ProductFormPopup.tsx")).toMatch(
      /id="product-price"[\s\S]{0,300}?inputMode="numeric"/,
    );
    expect(read("src/components/CatalogueEditor.tsx")).toMatch(
      /aria-label=\{`Price for \$\{choice\}`\}[\s\S]{0,200}?inputMode="numeric"/,
    );
    expect(read("src/components/BulkCatalogue.tsx")).toMatch(
      /id=\{`bulk-price-\$\{group\.id\}`\}[\s\S]{0,300}?inputMode="numeric"/,
    );
  });
});
