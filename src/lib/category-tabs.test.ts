import { describe, expect, it } from "vitest";

import { deriveCategories, filterByCategory, shouldShowCategoryTabs } from "@/lib/category-tabs";

const item = (category: string | null | undefined): { category?: string | null } =>
  category === undefined ? {} : { category };

describe("deriveCategories", () => {
  it("returns distinct categories in first-appearance order", () => {
    expect(deriveCategories([item("Cake"), item("Shake"), item("Cake"), item("Jeans")])).toEqual(["Cake", "Shake", "Jeans"]);
  });

  it("skips missing and blank categories and trims whitespace", () => {
    expect(deriveCategories([item(null), item(undefined), item(""), item("  "), item(" Cake ")])).toEqual(["Cake"]);
  });

  it("groups case-insensitively, keeping first-seen casing", () => {
    expect(deriveCategories([item("Cake"), item("cake"), item("CAKE"), item("Shake")])).toEqual(["Cake", "Shake"]);
    expect(shouldShowCategoryTabs([item("Cake"), item("cake")])).toBe(false);
  });

  it("returns an empty list when no product has a category", () => {
    expect(deriveCategories([item(null), item("")])).toEqual([]);
  });
});

describe("shouldShowCategoryTabs", () => {
  it("hides the row below two categories", () => {
    expect(shouldShowCategoryTabs([])).toBe(false);
    expect(shouldShowCategoryTabs([item("Cake"), item("Cake"), item(null)])).toBe(false);
  });

  it("shows the row at two or more categories", () => {
    expect(shouldShowCategoryTabs([item("Cake"), item("Shake")])).toBe(true);
  });
});

describe("filterByCategory", () => {
  const items = [
    { id: "1", category: "Cake" },
    { id: "2", category: "Shake" },
    { id: "3", category: null },
    { id: "4", category: "Cake" },
  ];

  it("All (null) returns every product, including uncategorised ones", () => {
    expect(filterByCategory(items, null).map((i) => i.id)).toEqual(["1", "2", "3", "4"]);
  });

  it("a category returns only its products", () => {
    expect(filterByCategory(items, "Cake").map((i) => i.id)).toEqual(["1", "4"]);
    expect(filterByCategory(items, "Shake").map((i) => i.id)).toEqual(["2"]);
  });

  it("matching is case-insensitive", () => {
    const mixed = [
      { id: "1", category: "Cake" },
      { id: "2", category: "cake" },
      { id: "3", category: "Shake" },
    ];
    expect(filterByCategory(mixed, "Cake").map((i) => i.id)).toEqual(["1", "2"]);
  });
});
