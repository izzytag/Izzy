import { describe, expect, it } from "vitest";
import {
  MENU_CATEGORIES,
  isMenu,
  isMissingShopTypeColumnError,
  shopTypeOf,
  typeWords,
  withoutShopTypeField,
} from "@/lib/shop-type";

describe("shopTypeOf", () => {
  it("defaults to shop for missing/null/unknown values (pre-migration + existing sellers)", () => {
    expect(shopTypeOf(null)).toBe("shop");
    expect(shopTypeOf(undefined)).toBe("shop");
    expect(shopTypeOf({})).toBe("shop");
    expect(shopTypeOf({ shop_type: null })).toBe("shop");
    expect(shopTypeOf({ shop_type: "shop" })).toBe("shop");
    expect(shopTypeOf({ shop_type: "restaurant" })).toBe("shop");
    expect(shopTypeOf({ shop_type: "MENU" })).toBe("shop");
  });

  it("only an exact 'menu' is a menu", () => {
    expect(shopTypeOf({ shop_type: "menu" })).toBe("menu");
    expect(isMenu({ shop_type: "menu" })).toBe(true);
    expect(isMenu({ shop_type: "shop" })).toBe(false);
    expect(isMenu(null)).toBe(false);
  });
});

describe("typeWords", () => {
  it("shop wording is exactly today's copy", () => {
    const w = typeWords("shop");
    expect(w.place).toBe("shop");
    expect(w.myPlace).toBe("My Shop");
    expect(w.items).toBe("Products");
    expect(w.item).toBe("product");
    expect(w.addItem).toBe("Add product");
  });

  it("menu wording speaks restaurant", () => {
    const w = typeWords("menu");
    expect(w.place).toBe("menu");
    expect(w.myPlace).toBe("My Menu");
    expect(w.items).toBe("Menu items");
    expect(w.item).toBe("dish");
    expect(w.itemsLower).toBe("dishes");
    expect(w.addItem).toBe("Add Dish");
  });

  it("menu categories are the restaurant sections", () => {
    expect([...MENU_CATEGORIES]).toEqual(["Starters", "Main Course", "Breads & Rice", "Desserts", "Drinks"]);
  });
});

describe("pre-migration fallback helpers", () => {
  it("detects a missing shop_type column error", () => {
    expect(isMissingShopTypeColumnError({ message: "Could not find the 'shop_type' column of 'profiles' in the schema cache", code: "PGRST204" })).toBe(true);
    expect(isMissingShopTypeColumnError({ message: 'column profiles.shop_type does not exist', code: "42703" })).toBe(true);
    expect(isMissingShopTypeColumnError({ message: "duplicate key value violates unique constraint", code: "23505" })).toBe(false);
    expect(isMissingShopTypeColumnError({ message: "Could not find the 'brand_color' column", code: "PGRST204" })).toBe(false);
    expect(isMissingShopTypeColumnError(null)).toBe(false);
  });

  it("withoutShopTypeField strips only shop_type", () => {
    expect(withoutShopTypeField({ shop_type: "menu", display_name: "X", whatsapp: "91" })).toEqual({ display_name: "X", whatsapp: "91" });
  });
});
