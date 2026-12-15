import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

// Mukesh 2026-12-15: text coming outside buttons in many places.
describe("button text wraps inside, never outside", () => {
  it("shared Button wraps, min-height not fixed height", () => {
    const b = read("src/components/ui/button.tsx");
    expect(b).toContain("whitespace-normal");
    expect(b).toContain("break-words");
    expect(b).toContain("min-h-11 h-auto");
    expect(b).not.toContain("whitespace-nowrap");
  });
  it("tabs/select/badge wrap", () => {
    expect(read("src/components/ui/tabs.tsx")).toContain("whitespace-normal");
    expect(read("src/components/ui/badge.tsx")).toContain("break-words");
    expect(read("src/components/ui/select.tsx")).toContain("min-h-11 h-auto");
  });
  it("global safety + reveal never stuck invisible", () => {
    const css = read("src/styles.css");
    expect(css).toContain("overflow-x: clip");
    expect(css).toContain("overflow-wrap: break-word");
    expect(css).toContain("reveal-fallback");
  });
  it("Save price wraps and input can shrink on phone", () => {
    const f = read("src/components/FranchiseOutletView.tsx");
    expect(f).not.toContain("shrink-0 whitespace-nowrap");
    expect(f).toContain("min-w-0 flex-1");
  });
});
