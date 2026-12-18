import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): the error page "Try again" / "Go home"
// actions were py-2 text, about 36px tall, hard to tap on phone.
// Both now have a 44px tall hit area, same look.
describe("error page actions are easy to tap", () => {
  it("Try again and Go home carry min-h-[44px]", () => {
    const src = readFileSync("src/routes/__root.tsx", "utf8");
    for (const label of ["Try again", "Go home"]) {
      const at = src.indexOf(label);
      expect(at).toBeGreaterThan(-1);
      expect(src.slice(Math.max(0, at - 300), at)).toContain("min-h-[44px]");
    }
  });
});
