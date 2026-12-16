import { describe, expect, it } from "vitest";
import { gatePublicItems, hiddenItemsPrompt, isOutletLive } from "./plan-gating";

describe("subscription gating", () => {
  it("free page with 50 dishes shows first 5 publicly, 45 hidden", () => {
    const dishes = Array.from({ length: 50 }, (_, i) => `dish-${i + 1}`);
    const { visible, hiddenCount } = gatePublicItems(dishes, false);
    expect(visible).toEqual(["dish-1", "dish-2", "dish-3", "dish-4", "dish-5"]);
    expect(hiddenCount).toBe(45);
    expect(hiddenItemsPrompt(hiddenCount)).toContain("45 items are saved but hidden");
  });

  it("pro page shows every dish", () => {
    const dishes = Array.from({ length: 50 }, (_, i) => i);
    expect(gatePublicItems(dishes, true)).toEqual({ visible: dishes, hiddenCount: 0 });
    expect(hiddenItemsPrompt(0)).toBeNull();
  });

  it("first outlet is the free live link, later outlets lock until paid", () => {
    expect(isOutletLive(0, false)).toBe(true);
    expect(isOutletLive(1, false)).toBe(false);
    expect(isOutletLive(2, false)).toBe(false);
    expect(isOutletLive(1, true)).toBe(true);
    // Single / Shop pages are not outlets: always live.
    expect(isOutletLive(null, false)).toBe(true);
  });
});
