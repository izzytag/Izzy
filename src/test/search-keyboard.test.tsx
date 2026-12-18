import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): search fields were plain text inputs, so
// the phone keyboard showed a generic return key and no clear button.
// type="search" + enterKeyHint="search" gives the search key (and a
// clear button where the browser offers one).
describe("search fields open the phone search keyboard", () => {
  it.each([
    ["src/routes/_authenticated/dashboard.products.tsx", "Search ${words.itemsLower}"],
    ["src/components/FranchiseMasterMenu.tsx", 'placeholder="Search dishes"'],
    ["src/routes/admin.businesses.tsx", 'aria-label="Search businesses"'],
  ])("%s", (file, marker) => {
    const src = read(file);
    const at = src.indexOf(marker);
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(Math.max(0, at - 400), at + 400);
    expect(field).toContain('type="search"');
    expect(field).toContain('enterKeyHint="search"');
    expect(field).toContain('autoComplete="off"');
  });
});
