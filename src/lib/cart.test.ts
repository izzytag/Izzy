import { describe, expect, it } from "vitest";
import {
  addToCart,
  cartCount,
  cartKey,
  cartStorageKey,
  cartTitle,
  clampQuantity,
  parseCart,
  removeFromCart,
  serializeCart,
  setCartQuantity,
  type CartEntry,
} from "@/lib/cart";

const CAKE = { id: "1", title: "Chocolate cake", price: "₹499" };
const LOAF = { id: "2", title: "Sourdough loaf", price: "₹199" };

describe("cart helpers", () => {
  it("clamps quantities to 1–99", () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-3)).toBe(1);
    expect(clampQuantity(2.7)).toBe(2);
    expect(clampQuantity(500)).toBe(99);
    expect(clampQuantity(Number.NaN)).toBe(1);
  });

  it("keys lines by product + option and titles carry the option", () => {
    expect(cartKey("9", "500g")).toBe("9|500g");
    expect(cartTitle("Cookies", "Pack size", "500g")).toBe("Cookies (Pack size: 500g)");
    expect(cartTitle("Cookies", "Pack size", "")).toBe("Cookies");
  });

  it("adds a new line with the chosen quantity", () => {
    const cart = addToCart([], CAKE, "Option", "", 3);
    expect(cart).toEqual([{ key: "1|", id: "1", title: "Chocolate cake", price: "₹499", quantity: 3 }]);
    expect(cartCount(cart)).toBe(3);
  });

  it("merges the same product + option into one line", () => {
    let cart = addToCart([], CAKE, "Size", "L", 2);
    cart = addToCart(cart, CAKE, "Size", "L", 1);
    expect(cart).toHaveLength(1);
    expect(cart[0]?.quantity).toBe(3);
    expect(cart[0]?.title).toBe("Chocolate cake (Size: L)");
  });

  it("keeps different options of one product as separate lines", () => {
    let cart = addToCart([], CAKE, "Size", "L", 1);
    cart = addToCart(cart, CAKE, "Size", "M", 1);
    expect(cart).toHaveLength(2);
    expect(cart.map((e) => e.key)).toEqual(["1|L", "1|M"]);
  });

  it("merging never exceeds the quantity cap", () => {
    let cart = addToCart([], CAKE, "Option", "", 98);
    cart = addToCart(cart, CAKE, "Option", "", 5);
    expect(cart[0]?.quantity).toBe(99);
  });

  it("steppers and remove work by key", () => {
    let cart = addToCart([], CAKE, "Option", "", 1);
    cart = addToCart(cart, LOAF, "Option", "", 1);
    cart = setCartQuantity(cart, "1|", 4);
    expect(cart[0]?.quantity).toBe(4);
    cart = setCartQuantity(cart, "1|", 0);
    expect(cart[0]?.quantity).toBe(1);
    cart = removeFromCart(cart, "2|");
    expect(cart.map((e) => e.id)).toEqual(["1"]);
  });
});

describe("cart persistence", () => {
  const PRODUCTS = [CAKE, LOAF];

  it("round-trips through storage", () => {
    let cart: CartEntry[] = addToCart([], CAKE, "Option", "", 2);
    cart = addToCart(cart, LOAF, "Option", "", 1);
    expect(parseCart(serializeCart(cart), PRODUCTS)).toEqual(cart);
    expect(cartStorageKey("cakefactory")).toBe("izzy-cart-cakefactory");
  });

  it("drops lines whose product no longer exists", () => {
    const raw = serializeCart([
      { key: "1|", id: "1", title: "Chocolate cake", price: "₹499", quantity: 1 },
      { key: "gone|", id: "gone", title: "Deleted product", price: "₹99", quantity: 1 },
    ]);
    const cart = parseCart(raw, PRODUCTS);
    expect(cart.map((e) => e.id)).toEqual(["1"]);
  });

  it("refreshes prices from the current product on load", () => {
    const raw = serializeCart([{ key: "1|", id: "1", title: "Chocolate cake", price: "₹399", quantity: 2 }]);
    const cart = parseCart(raw, [{ id: "1", price: "₹549" }]);
    expect(cart[0]?.price).toBe("₹549");
    expect(cart[0]?.quantity).toBe(2);
  });

  it("survives empty and malformed storage", () => {
    expect(parseCart(null, PRODUCTS)).toEqual([]);
    expect(parseCart("not json", PRODUCTS)).toEqual([]);
    expect(parseCart('{"nope":true}', PRODUCTS)).toEqual([]);
    expect(parseCart('[{"id":1},null,"x"]', PRODUCTS)).toEqual([]);
  });
});
