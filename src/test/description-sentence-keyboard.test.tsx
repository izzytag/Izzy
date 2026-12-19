import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): customer-facing description boxes did not
// capitalise sentences, so owners typed shop bios and dish/product
// descriptions in lower case and fixed them by hand. All four now
// capitalise each sentence, like contact and support messages.
describe("description boxes capitalise sentences", () => {
  it.each([
    ["src/components/BusinessDetails.tsx", 'id="shop-bio"'],
    ["src/routes/_authenticated/onboarding.tsx", 'id="ob-bio"'],
    ["src/components/CatalogueEditor.tsx", "-description"],
    ["src/components/BulkCatalogue.tsx", "bulk-desc-"],
  ])("%s %s uses autoCapitalize sentences", (file, id) => {
    const src = readFileSync(file, "utf8");
    const at = src.indexOf(id);
    expect(at).toBeGreaterThan(-1);
    expect(src.slice(at, at + 720)).toContain('autoCapitalize="sentences"');
  });
});
