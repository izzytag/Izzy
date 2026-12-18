import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Phone-first (2026-12-18): the delivery-address field in the order
// form offered no autofill, so customers typed their full address by
// hand on the phone. autoComplete="street-address" lets the phone
// offer the saved address in one tap.
describe("order delivery address offers autofill", () => {
  it("OrderForm address field carries street-address autofill", () => {
    const src = readFileSync("src/components/OrderForm.tsx", "utf8");
    const at = src.indexOf('id="order-address"');
    expect(at).toBeGreaterThan(-1);
    const field = src.slice(at, at + 300);
    expect(field).toContain('autoComplete="street-address"');
    expect(field).toContain('name="address"');
  });
});
