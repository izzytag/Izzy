import { describe, expect, it } from "vitest";

import {
  alignOptionPrices,
  cardPriceLabel,
  hasOptionPricesField,
  isMissingOptionPricesColumnError,
  lowestOptionPrice,
  optionPriceFor,
  optionSummaryLabel,
  overlayFranchiseDishOptions,
  withoutOptionPricesField,
} from "@/lib/option-prices";
import { addToCart, parseCart, serializeCart } from "@/lib/cart";
import { bagMessage, bagTotal } from "@/lib/themes";

const BIRYANI = {
  price: "₹299",
  options: ["Half", "Full"],
  option_prices: ["₹199", "₹299"],
};

describe("optionPriceFor", () => {
  it("returns the chosen variation's price", () => {
    expect(optionPriceFor(BIRYANI, "Half")).toBe("₹199");
    expect(optionPriceFor(BIRYANI, "Full")).toBe("₹299");
  });

  it("falls back to the base price without option_prices (pre-0016 data)", () => {
    expect(optionPriceFor({ price: "₹299", options: ["Half", "Full"] }, "Half")).toBe("₹299");
  });

  it("falls back to the base price for blank entries and unknown options", () => {
    expect(optionPriceFor({ ...BIRYANI, option_prices: ["", "₹299"] }, "Half")).toBe("₹299");
    expect(optionPriceFor(BIRYANI, "Quarter")).toBe("₹299");
    expect(optionPriceFor(BIRYANI, "")).toBe("₹299");
  });

  it("handles mismatched lengths without throwing", () => {
    expect(optionPriceFor({ ...BIRYANI, option_prices: ["₹199"] }, "Full")).toBe("₹299");
    expect(optionPriceFor({ ...BIRYANI, option_prices: ["₹199", "₹299", "₹399"] }, "Full")).toBe("₹299");
  });
});

describe("lowestOptionPrice / cardPriceLabel", () => {
  it("shows the lowest variation price with onwards when prices vary", () => {
    expect(lowestOptionPrice(BIRYANI)).toEqual({ price: "₹199", varies: true });
    expect(cardPriceLabel(BIRYANI)).toBe("₹199 onwards");
  });

  it("keeps the plain price when every variation costs the same", () => {
    const flat = { price: "₹299", options: ["Mild", "Hot"], option_prices: ["₹299", "₹299"] };
    expect(cardPriceLabel(flat)).toBe("₹299");
  });

  it("keeps today's behaviour without options or without option_prices", () => {
    expect(cardPriceLabel({ price: "₹499" })).toBe("₹499");
    expect(cardPriceLabel({ price: "₹299", options: ["Half", "Full"] })).toBe("₹299");
    expect(cardPriceLabel({ price: null, options: ["Half"] })).toBeNull();
  });

  it("counts the base price as the fallback for unpriced variations", () => {
    // Half has no own price -> base ₹299; Full ₹349. Lowest is ₹299 and prices vary.
    expect(cardPriceLabel({ price: "₹299", options: ["Half", "Full"], option_prices: ["", "₹349"] })).toBe("₹299 onwards");
  });
});

describe("alignOptionPrices", () => {
  it("aligns prices to the sanitised option list by value", () => {
    expect(alignOptionPrices(["S", "M"], ["S", "M", "S"], ["₹899", "₹999", "₹899"], "₹999")).toEqual(["₹899", "₹999"]);
  });

  it("replaces blank or unusable prices with the base price", () => {
    expect(alignOptionPrices(["Half", "Full"], ["Half", "Full"], ["", "abc"], "₹299")).toEqual(["₹299", "₹299"]);
    expect(alignOptionPrices(["Half"], ["Half"], ["₹0"], "₹299")).toEqual(["₹299"]);
  });
});

describe("cart pricing with variations", () => {
  it("prices cart lines by the chosen variation and totals them", () => {
    let cart = addToCart([], { id: "1", title: "Biryani", price: optionPriceFor(BIRYANI, "Half") }, "Portion", "Half", 2);
    cart = addToCart(cart, { id: "1", title: "Biryani", price: optionPriceFor(BIRYANI, "Full") }, "Portion", "Full", 1);
    expect(cart).toHaveLength(2);
    expect(bagTotal(cart)).toBe("₹697");
    const message = bagMessage(cart, { shopName: "Spice Route" });
    expect(message).toContain('"Biryani (Portion: Half)" × 2 — ₹199 each — ₹398');
    expect(message).toContain("Total: ₹697");
  });

  it("restores saved lines at the variation's current price", () => {
    const cart = addToCart([], { id: "1", title: "Biryani", price: "₹199" }, "Portion", "Half", 1);
    const restored = parseCart(serializeCart(cart), [{ id: "1", ...BIRYANI, option_prices: ["₹219", "₹319"] }]);
    expect(restored[0]?.price).toBe("₹219");
  });
});

describe("pre-migration degradation helpers", () => {
  it("recognises the missing-column error for option_prices only", () => {
    expect(isMissingOptionPricesColumnError({ message: "Could not find the 'option_prices' column of 'links' in the schema cache", code: "PGRST204" })).toBe(true);
    expect(isMissingOptionPricesColumnError({ message: "column links.option_prices does not exist", code: "42703" })).toBe(true);
    expect(isMissingOptionPricesColumnError({ message: "Could not find the 'options' column", code: "PGRST204" })).toBe(false);
    expect(isMissingOptionPricesColumnError(null)).toBe(false);
  });

  it("strips only option_prices from a patch", () => {
    const patch = { title: "T", options: ["Half"], option_prices: ["₹199"] };
    expect(hasOptionPricesField(patch)).toBe(true);
    expect(withoutOptionPricesField(patch)).toEqual({ title: "T", options: ["Half"] });
  });
});

describe("franchise size options on the customer menu", () => {
  const pizzaMaster = {
    id: "dish-pizza",
    option_label: "Size",
    options: ["Small", "Medium", "Large"],
    option_prices: ["₹199", "₹299", "₹399"],
  };

  it("repairs a stale published outlet row from the master dish", () => {
    const stale = {
      id: "link-pizza",
      title: "Pizza",
      price: "₹299",
      franchise_dish_id: "dish-pizza",
      option_label: null,
      options: [] as string[],
      option_prices: [] as string[],
    };
    const own = { ...stale, id: "link-own", franchise_dish_id: null };
    const [repaired, untouched] = overlayFranchiseDishOptions([stale, own], [pizzaMaster]);
    expect(repaired).toMatchObject({
      option_label: "Size",
      options: ["Small", "Medium", "Large"],
      option_prices: ["₹199", "₹299", "₹399"],
    });
    expect(cardPriceLabel(repaired!)).toBe("₹199 onwards");
    expect(optionSummaryLabel(repaired!)).toBe("Size: Small ₹199 · Medium ₹299 · Large ₹399");
    expect(untouched?.options).toEqual([]);
  });

  it("reflects any dish update, not only Pizza sizes", () => {
    const stale = {
      id: "link-biryani",
      title: "Veg Biryani",
      description: "Old description",
      category: "Main Course",
      price: "₹229",
      image_urls: ["old.jpg"],
      franchise_dish_id: "dish-biryani",
      option_label: null,
      options: [] as string[],
      option_prices: [] as string[],
    };
    const [repaired] = overlayFranchiseDishOptions([stale], [
      {
        id: "dish-biryani",
        name: "Hyderabadi Veg Biryani",
        description: "Layered basmati with raita.",
        category: "Breads & Rice",
        image_urls: ["new.jpg"],
        option_label: "Portion",
        options: ["Half", "Full"],
        option_prices: ["₹149", "₹229"],
      },
    ]);
    expect(repaired).toMatchObject({
      title: "Hyderabadi Veg Biryani",
      description: "Layered basmati with raita.",
      category: "Breads & Rice",
      image_urls: ["new.jpg"],
      option_label: "Portion",
      options: ["Half", "Full"],
      option_prices: ["₹149", "₹229"],
      // Published price kept: it may be this outlet's override.
      price: "₹229",
    });
  });
});
