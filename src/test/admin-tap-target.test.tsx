import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): admin header nav links were 40px tall and the
// "Seller dashboard" and recent-registration "View" links were bare inline
// text, about 20px tall, hard to tap on phone. All are now 44px tap
// targets, same look.
describe("admin links get a 44px phone tap target", () => {
  it("admin nav links are 44px tall", () => {
    const src = readFileSync("src/routes/admin.tsx", "utf8");
    expect(src).toContain('"flex min-h-[44px] items-center gap-1.5');
    expect(src).not.toContain("min-h-[40px]");
  });

  it("seller dashboard link is 44px tall", () => {
    const src = readFileSync("src/routes/admin.tsx", "utf8");
    expect(src).toContain('to="/dashboard" className="inline-flex min-h-[44px] items-center');
  });

  it("recent registration View link is 44px tall", () => {
    const src = readFileSync("src/routes/admin.index.tsx", "utf8");
    expect(src).toContain('className="inline-flex min-h-[44px] items-center px-1 text-sm font-semibold');
  });
});
