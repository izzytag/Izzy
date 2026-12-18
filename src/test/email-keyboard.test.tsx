import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Phone-first (2026-12-18): email fields let the phone keyboard
// auto-capitalise and autocorrect the address, so a login or reply
// address could be changed while typing. Turn both off and open the
// email keyboard (with @) on every email field.
describe("email fields do not auto-capitalise on phone", () => {
  it.each([
    ["src/routes/auth.tsx", 'id="email"'],
    ["src/routes/contact.tsx", 'id="c-email"'],
    ["src/components/ReportShopButton.tsx", 'id="report-email"'],
  ])("%s", (file, id) => {
    const src = read(file);
    const at = src.indexOf(id);
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 600);
    expect(field).toContain('autoCapitalize="none"');
    expect(field).toContain('autoCorrect="off"');
    expect(field).toContain('inputMode="email"');
  });
});
