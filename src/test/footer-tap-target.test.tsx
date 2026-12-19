import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): footer links were py-2 text, about 40px
// tall, under the 44px tap target used across the site. Every footer
// link now gets a full 44px row so it is easy to tap on phone.
describe("footer links get a 44px phone tap target", () => {
  it("all six site links are 44px tall rows", () => {
    const src = readFileSync("src/components/SiteFooter.tsx", "utf8");
    const links = src.match(/<Link to="\/(pricing|guides|partners|contact|privacy|terms)"/g) ?? [];
    expect(links).toHaveLength(6);
    expect(src.match(/min-h-\[44px\]/g) ?? []).toHaveLength(6);
    expect(src).not.toContain('className="block py-2');
  });
});
