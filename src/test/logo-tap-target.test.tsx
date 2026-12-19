import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): the Izzy logo home link was only as tall as
// its 28px icon, hard to tap on phone in the header, dashboard, auth and
// footer. It is now a 44px tap target, same look.
describe("logo home link gets a 44px phone tap target", () => {
  it("logo link is 44px tall with a clear label", () => {
    const src = readFileSync("src/components/Logo.tsx", "utf8");
    expect(src).toContain('aria-label="Izzy home"');
    expect(src).toContain('className="flex min-h-[44px] items-center');
  });
});
