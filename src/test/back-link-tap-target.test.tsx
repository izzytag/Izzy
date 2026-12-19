import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): the "All guides" back link on guide articles
// and the "All businesses" back link in admin were bare inline text,
// about 20px tall, hard to tap on phone. Both are now 44px tap targets,
// same look.
describe("back links get a 44px phone tap target", () => {
  it("guide article back link is 44px tall", () => {
    const src = readFileSync("src/components/GuideArticle.tsx", "utf8");
    expect(src).toContain('to="/guides" className="inline-flex min-h-[44px] items-center');
  });

  it("admin business back link is 44px tall", () => {
    const src = readFileSync("src/routes/admin.business.$userId.tsx", "utf8");
    expect(src).toContain('to="/admin/businesses" className="inline-flex min-h-[44px] items-center');
  });
});
