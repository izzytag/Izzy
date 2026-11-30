import { describe, expect, it } from "vitest";
import { nextPosition, positionsToHeal } from "@/lib/product-order";

function rows(...positions: number[]) {
  return positions.map((position, i) => ({ id: `r${i}`, position }));
}

describe("nextPosition", () => {
  it("starts at 0 when there are no rows", () => {
    expect(nextPosition([])).toBe(0);
  });

  it("is one past the last position for a clean list", () => {
    expect(nextPosition(rows(0, 1, 2))).toBe(3);
  });

  it("uses max + 1, not the row count, after deletions leave gaps", () => {
    // positions [0, 2, 5]: row count would give 3, duplicating
    // nothing here but landing mid-list; max + 1 appends at the end.
    expect(nextPosition(rows(0, 2, 5))).toBe(6);
  });

  it("never duplicates an existing position when positions repeat", () => {
    // The old count-based insert duplicated positions: [0, 1, 2],
    // delete the middle row -> [0, 2] (2 rows), insert at count 2
    // -> two rows share position 2 and the order jumbles.
    expect(nextPosition(rows(0, 1, 1))).toBe(2);
    expect(nextPosition(rows(0, 1, 2, 2))).toBe(3);
  });

  it("handles unsorted input", () => {
    expect(nextPosition(rows(4, 0, 9, 2))).toBe(10);
  });
});

describe("positionsToHeal", () => {
  it("returns nothing for an already-clean list", () => {
    expect(positionsToHeal(rows(0, 1, 2, 3))).toEqual([]);
    expect(positionsToHeal([])).toEqual([]);
  });

  it("renumbers duplicates in the current order", () => {
    const changed = positionsToHeal(rows(0, 1, 1, 2));
    expect(changed).toEqual([
      { id: "r2", position: 2 },
      { id: "r3", position: 3 },
    ]);
  });

  it("closes gaps after deletions", () => {
    const changed = positionsToHeal(rows(0, 2, 5));
    expect(changed).toEqual([
      { id: "r1", position: 1 },
      { id: "r2", position: 2 },
    ]);
  });

  it("only returns rows whose position actually changes", () => {
    const changed = positionsToHeal(rows(0, 1, 7));
    expect(changed).toEqual([{ id: "r2", position: 2 }]);
  });

  it("preserves the visible order rather than re-sorting", () => {
    // Rows arrive in display order (position, then created_at);
    // healing must keep that sequence, just renumber it. The
    // middle row already holds its correct slot (1), so only the
    // other two are returned for saving.
    const changed = positionsToHeal([
      { id: "newer-tie", position: 1 },
      { id: "older-tie", position: 1 },
      { id: "last", position: 4 },
    ]);
    expect(changed).toEqual([
      { id: "newer-tie", position: 0 },
      { id: "last", position: 2 },
    ]);
  });
});
