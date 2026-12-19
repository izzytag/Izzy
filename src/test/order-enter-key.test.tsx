import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-19): the customer order form's delivery
// address and seller note showed a generic return key, so customers
// tapped the next field by hand. Address now shows Next (and
// capitalises each word); the last field, the note, shows Done.
describe("order form fields show the right phone keyboard action key", () => {
  const src = readFileSync("src/components/OrderForm.tsx", "utf8");
  it.each([
    ["order-address", 'enterKeyHint="next"', 'autoCapitalize="words"'],
    ["order-note", 'enterKeyHint="done"', 'autoCapitalize="sentences"'],
  ])("%s carries %s and %s", (id, hint, cap) => {
    const at = src.indexOf(`id="${id}"`);
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 400);
    expect(field).toContain(hint);
    expect(field).toContain(cap);
  });
});
