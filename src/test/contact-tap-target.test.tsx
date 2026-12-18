import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): the Contact page phone and email links were
// bare inline text, about 20px tall, hard to tap on phone. Each now sits
// in a 44px row and the link itself is a 44px tap target, same look.
describe("contact phone/email links get a 44px phone tap target", () => {
  it("both direct-contact links are 44px tall", () => {
    const src = readFileSync("src/routes/contact.tsx", "utf8");
    expect(src).toContain('href="tel:+917900106473" className="inline-flex min-h-[44px] items-center');
    expect(src).toContain('href="mailto:izzytag.shop@gmail.com" className="inline-flex min-h-[44px] items-center');
    expect(src.match(/flex min-h-\[44px\] flex-wrap items-center/g) ?? []).toHaveLength(2);
  });
});
