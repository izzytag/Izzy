import { describe, expect, it } from "vitest";
import {
  buildProductInsert,
  capBatch,
  clampSlideIndex,
  dedupeByHash,
  freeSlots,
  MAX_PHOTOS_PER_BATCH,
  newGroup,
  nextSlideIndex,
  prevSlideIndex,
  readyGroups,
  sha256Hex,
  slideIndexAfterRemoval,
  slideIndexAfterSplit,
  slideIndexFromScroll,
  splitForPublish,
  ungroupedPhotos,
  validateGroup,
  type BulkGroup,
  type BulkPhoto,
} from "@/lib/bulk-catalogue";

function textBuffer(s: string): ArrayBuffer {
  return new TextEncoder().encode(s).buffer as ArrayBuffer;
}

function photo(id: string, hash: string | null): BulkPhoto {
  return { id, hash, url: `https://example.test/${id}.jpg`, fileName: `${id}.jpg` };
}

function group(photoIds: string[], title = "Cake"): BulkGroup {
  return { ...newGroup(photoIds), title, price: "₹499", description: "Fresh", category: "Bakery" };
}

describe("sha256Hex", () => {
  it("matches the known SHA-256 vector for 'abc'", async () => {
    await expect(sha256Hex(textBuffer("abc"))).resolves.toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("gives different hashes for different bytes", async () => {
    const a = await sha256Hex(textBuffer("photo-one"));
    const b = await sha256Hex(textBuffer("photo-two"));
    expect(a).not.toBe(b);
  });
});

describe("dedupeByHash", () => {
  it("removes an exact duplicate and keeps the first copy", () => {
    const seen = new Set(["hash-a"]);
    const { kept, removedCount, seenHashes } = dedupeByHash(
      [photo("p1", "hash-a"), photo("p2", "hash-b"), photo("p3", "hash-b")],
      seen,
    );
    expect(kept.map((p) => p.id)).toEqual(["p2"]);
    expect(removedCount).toBe(2);
    expect(seenHashes.has("hash-b")).toBe(true);
  });

  it("never treats a photo without a hash as a duplicate", () => {
    const { kept, removedCount } = dedupeByHash([photo("p1", null), photo("p2", null)], new Set());
    expect(kept).toHaveLength(2);
    expect(removedCount).toBe(0);
  });

  it("carries seen hashes into the next pick", () => {
    const first = dedupeByHash([photo("p1", "hash-a")], new Set());
    const second = dedupeByHash([photo("p2", "hash-a")], first.seenHashes);
    expect(second.kept).toHaveLength(0);
    expect(second.removedCount).toBe(1);
  });
});

describe("capBatch", () => {
  it("keeps everything when the pick is at or under the batch limit", () => {
    const twenty = Array.from({ length: MAX_PHOTOS_PER_BATCH }, (_, i) => i);
    expect(capBatch(twenty)).toEqual({ kept: twenty, droppedCount: 0 });
    expect(capBatch([1, 2, 3])).toEqual({ kept: [1, 2, 3], droppedCount: 0 });
    expect(capBatch([])).toEqual({ kept: [], droppedCount: 0 });
  });

  it("keeps the first 20 and counts the rest as dropped", () => {
    const twentyFive = Array.from({ length: 25 }, (_, i) => i);
    const { kept, droppedCount } = capBatch(twentyFive);
    expect(kept).toEqual(twentyFive.slice(0, 20));
    expect(droppedCount).toBe(5);
  });

  it("honours a custom limit", () => {
    expect(capBatch([1, 2, 3, 4], 2)).toEqual({ kept: [1, 2], droppedCount: 2 });
  });
});

describe("grouping", () => {
  it("ungroupedPhotos returns only photos in no group", () => {
    const photos = [photo("p1", "a"), photo("p2", "b"), photo("p3", "c")];
    const groups = [group(["p1"])];
    expect(ungroupedPhotos(photos, groups).map((p) => p.id)).toEqual(["p2", "p3"]);
  });

  it("a group needs a photo and a name — price is optional, like Add Dish", () => {
    expect(validateGroup({ ...newGroup(["p1"]), title: "" })).toBe(
      "Add a name for every product before publishing.",
    );
    expect(validateGroup({ ...newGroup([]), title: "Cake" })).toBe(
      "Each product needs at least one photo.",
    );
    expect(validateGroup({ ...newGroup(["p1"]), title: "Cake", price: "" })).toBeNull();
    expect(validateGroup(group(["p1"]))).toBeNull();
  });

  it("readyGroups keeps only valid groups", () => {
    const groups = [group(["p1"]), { ...newGroup(["p2"]), title: "" }];
    expect(readyGroups(groups)).toHaveLength(1);
  });
});

describe("free limit", () => {
  it("Free with 3 items has 2 slots", () => {
    expect(freeSlots(3, false)).toBe(2);
  });

  it("Free with 5 items has 0 slots", () => {
    expect(freeSlots(5, false)).toBe(0);
  });

  it("Pro has unlimited slots", () => {
    expect(freeSlots(99, true)).toBe(Number.POSITIVE_INFINITY);
  });

  it("publishes the first groups and holds the rest back on Free", () => {
    const groups = [1, 2, 3, 4, 5].map((n) => `g${n}`);
    const { toPublish, heldBack } = splitForPublish(groups, 3, false);
    expect(toPublish).toEqual(["g1", "g2"]);
    expect(heldBack).toEqual(["g3", "g4", "g5"]);
  });

  it("publishes everything on Pro", () => {
    const { toPublish, heldBack } = splitForPublish(["g1", "g2"], 5, true);
    expect(toPublish).toEqual(["g1", "g2"]);
    expect(heldBack).toEqual([]);
  });
});

describe("buildProductInsert", () => {
  it("builds a live product row with the single-add field limits", () => {
    const row = buildProductInsert({
      userId: "user-1",
      group: {
        ...group(["p1", "p2"]),
        title: `  ${"A".repeat(100)}  `,
        price: `  ${"9".repeat(40)}  `,
        description: "  Fresh cake  ",
        category: "  Bakery  ",
      },
      imageUrls: ["u1", "u2"],
      position: 7,
    });
    expect(row).toEqual({
      user_id: "user-1",
      kind: "product",
      title: "A".repeat(80),
      url: "",
      price: "9".repeat(30),
      description: "Fresh cake",
      category: "Bakery",
      option_label: null,
      options: [],
      option_prices: [],
      image_urls: ["u1", "u2"],
      position: 7,
      enabled: true,
    });
  });

  it("carries the option and per-choice prices, like the Add Dish pop-up", () => {
    const row = buildProductInsert({
      userId: "user-1",
      group: {
        ...newGroup(["p1"]),
        title: "Paneer Tikka",
        price: "₹249",
        optionLabel: "Size",
        options: ["Regular", "Large"],
        optionPrices: ["₹249", "₹349"],
      },
      imageUrls: ["u1"],
      position: 0,
    });
    expect(row.option_label).toBe("Size");
    expect(row.options).toEqual(["Regular", "Large"]);
    expect(row.option_prices).toEqual(["₹249", "₹349"]);
  });

  it("turns blank price, description and category into null", () => {
    const row = buildProductInsert({
      userId: "user-1",
      group: { ...newGroup(["p1"]), title: "Cake", price: "  ", description: "", category: "" },
      imageUrls: ["u1"],
      position: 0,
    });
    expect(row.price).toBeNull();
    expect(row.description).toBeNull();
    expect(row.category).toBeNull();
  });
});

describe("slide navigation", () => {
  it("clamps the index into range, and to 0 when there are no products", () => {
    expect(clampSlideIndex(0, 3)).toBe(0);
    expect(clampSlideIndex(2, 3)).toBe(2);
    expect(clampSlideIndex(5, 3)).toBe(2);
    expect(clampSlideIndex(-1, 3)).toBe(0);
    expect(clampSlideIndex(2, 0)).toBe(0);
  });

  it("next and previous stop at the ends", () => {
    expect(nextSlideIndex(0, 3)).toBe(1);
    expect(nextSlideIndex(2, 3)).toBe(2);
    expect(prevSlideIndex(2, 3)).toBe(1);
    expect(prevSlideIndex(0, 3)).toBe(0);
    expect(nextSlideIndex(0, 0)).toBe(0);
    expect(prevSlideIndex(0, 0)).toBe(0);
  });

  it("reads the settled slide from a scroll-snap row position", () => {
    expect(slideIndexFromScroll(0, 300, 4)).toBe(0);
    expect(slideIndexFromScroll(300, 300, 4)).toBe(1);
    expect(slideIndexFromScroll(460, 300, 4)).toBe(2);
    expect(slideIndexFromScroll(9999, 300, 4)).toBe(3);
    expect(slideIndexFromScroll(300, 0, 4)).toBe(0);
  });

  it("after deleting a product before the current one, the index shifts earlier", () => {
    // Viewing product 3 of 4; product 1 is deleted -> now viewing 2 of 3.
    expect(slideIndexAfterRemoval(2, 0, 3)).toBe(1);
  });

  it("after deleting the current product, the next one takes its place", () => {
    // Viewing product 2 of 4; it is deleted -> product 3 slides into place.
    expect(slideIndexAfterRemoval(1, 1, 3)).toBe(1);
  });

  it("after deleting the last product while viewing it, the index clamps to the new last", () => {
    expect(slideIndexAfterRemoval(3, 3, 3)).toBe(2);
    expect(slideIndexAfterRemoval(0, 0, 0)).toBe(0);
  });

  it("after deleting a product after the current one, the index stays", () => {
    expect(slideIndexAfterRemoval(0, 2, 3)).toBe(0);
  });

  it("splitting the current product keeps the seller on the first single", () => {
    // 4 photos split into 4 singles: 3 products added.
    expect(slideIndexAfterSplit(1, 1, 3, 6)).toBe(1);
  });

  it("splitting a product before the current one shifts the index later", () => {
    expect(slideIndexAfterSplit(2, 0, 3, 6)).toBe(5);
  });

  it("splitting a product after the current one leaves the index, clamped", () => {
    expect(slideIndexAfterSplit(0, 2, 3, 6)).toBe(0);
    expect(slideIndexAfterSplit(5, 0, 3, 6)).toBe(5);
  });
});
