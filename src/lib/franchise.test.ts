import { describe, expect, it } from "vitest";
import {
  describeOutletUsernameProblem,
  dishPriceAmount,
  franchiseBillLine,
  franchiseBillingState,
  franchiseMonthlyBill,
  franchiseOutletStatus,
  franchiseOutletStatusLabel,
  groupMenuDishesByCategory,
  isMissingFranchiseTableError,
  isValidOutletUsername,
  normalizeDishPrice,
  outletDishPrice,
  outletMenuItems,
  outletMenuPreviewDishes,
  parseOutletUsername,
  publishRowsForOutlet,
  suggestOutletUsername,
  validateBulkFranchiseDishes,
  validateFranchiseDish,
  validateFranchiseName,
  type FranchiseMasterDish,
  type MenuPreviewDish,
} from "./franchise";

describe("franchiseMonthlyBill", () => {
  it("charges ₹99 per outlet", () => {
    expect(franchiseMonthlyBill(0)).toBe(0);
    expect(franchiseMonthlyBill(1)).toBe(99);
    expect(franchiseMonthlyBill(5)).toBe(495);
  });

  it("never goes negative and floors fractional counts", () => {
    expect(franchiseMonthlyBill(-3)).toBe(0);
    expect(franchiseMonthlyBill(2.7)).toBe(198);
  });

  it("states the bill line with the math shown", () => {
    expect(franchiseBillLine(5)).toBe("5 outlets × ₹99 = ₹495/month");
    expect(franchiseBillLine(1)).toBe("1 outlet × ₹99 = ₹99/month");
  });
});

describe("validateFranchiseName", () => {
  it("accepts a real name and trims it", () => {
    expect(validateFranchiseName("  Sagar Gaire ")).toEqual({ ok: true, value: "Sagar Gaire" });
  });

  it("rejects a name shorter than 2 characters", () => {
    expect(validateFranchiseName("X")).toEqual({
      ok: false,
      error: "Please enter the franchise name.",
    });
  });
});

describe("outlet username parsing", () => {
  it("accepts a plain username — same rule as signup (letters, numbers, _)", () => {
    expect(parseOutletUsername("sagar_shivaji")).toBe("sagar_shivaji");
    expect(isValidOutletUsername("sagar_shivaji")).toBe(true);
    expect(isValidOutletUsername("spice_route")).toBe(true);
  });

  it("strips @ and a full izzytag.shop link", () => {
    expect(parseOutletUsername("@sagar_shivaji")).toBe("sagar_shivaji");
    expect(parseOutletUsername("https://izzytag.shop/sagar_shivaji")).toBe("sagar_shivaji");
    expect(parseOutletUsername("izzytag.shop/sagar_shivaji")).toBe("sagar_shivaji");
  });

  it("is forgiving about case and surrounding spaces", () => {
    expect(parseOutletUsername("  Sagar_Shivaji  ")).toBe("sagar_shivaji");
    expect(parseOutletUsername(" @Sagar_Shivaji ")).toBe("sagar_shivaji");
  });

  it("rejects malformed usernames", () => {
    expect(parseOutletUsername("Sagar Gaire")).toBeNull();
    expect(parseOutletUsername("ab")).toBeNull();
    expect(parseOutletUsername("-sagar-")).toBeNull();
    // Hyphens can never be a real Izzy username — signup strips
    // them — so a hyphenated name must not parse as an outlet.
    expect(parseOutletUsername("sagar-shivaji")).toBeNull();
    expect(isValidOutletUsername("sagar-shivaji")).toBe(false);
  });

  it("rejects reserved names that are real Izzy pages", () => {
    // izzytag.shop/privacy always opens Izzy's Privacy page, so an
    // outlet claimed under that name could never be reached.
    for (const name of ["guides", "contact", "terms", "privacy", "dashboard"]) {
      expect(isValidOutletUsername(name)).toBe(false);
      expect(parseOutletUsername(name)).toBeNull();
      expect(describeOutletUsernameProblem(name)).toMatch(/reserved by Izzy/);
    }
    expect(suggestOutletUsername("Privacy")).toBe("privacy_outlet");
  });
});

describe("describeOutletUsernameProblem", () => {
  it("says nothing for a fine username, however it was typed", () => {
    expect(describeOutletUsernameProblem("sunrise_bandra")).toBeNull();
    expect(describeOutletUsernameProblem(" @Sunrise_Bandra ")).toBeNull();
    expect(describeOutletUsernameProblem("https://izzytag.shop/sunrise_bandra")).toBeNull();
  });

  it("asks for the username when nothing was typed", () => {
    const problem = describeOutletUsernameProblem("");
    expect(problem).toMatch(/Type the outlet's Izzy username/);
    expect(problem).toMatch(/sunrise_bandra/);
    expect(describeOutletUsernameProblem(null)).toMatch(/Type the outlet's Izzy username/);
  });

  it("names a space and suggests the username without it", () => {
    expect(describeOutletUsernameProblem("sunrise bandra")).toBe(
      `Usernames can't contain spaces — try "sunrisebandra".`,
    );
    expect(describeOutletUsernameProblem("Sagar Gaire")).toMatch(/spaces/);
  });

  it("names a hyphen and suggests the username without it", () => {
    expect(describeOutletUsernameProblem("sunrise-bandra")).toBe(
      `Usernames can only use lowercase letters, numbers and _ — remove "-" from "sunrise-bandra" and try "sunrisebandra".`,
    );
  });

  it("names other bad characters, and too short / too long", () => {
    expect(describeOutletUsernameProblem("sunrise.bandra")).toMatch(/remove "\."/);
    expect(describeOutletUsernameProblem("ab")).toMatch(/at least 3 characters/);
    expect(describeOutletUsernameProblem("a".repeat(31))).toMatch(/at most 30 characters/);
  });

  it("names a reserved name", () => {
    expect(describeOutletUsernameProblem("dashboard")).toMatch(/reserved by Izzy/);
  });
});

describe("suggestOutletUsername", () => {
  it("turns an outlet name into a page name", () => {
    expect(suggestOutletUsername("Shivaji Nagar")).toBe("shivaji_nagar");
    expect(suggestOutletUsername("  Sunrise Foods — Bandra West  ")).toBe(
      "sunrise_foods_bandra_west",
    );
    expect(suggestOutletUsername("Café Aroma")).toBe("caf_aroma");
  });

  it("pads a too-short suggestion so it is always usable", () => {
    expect(suggestOutletUsername("Go")).toBe("go_outlet");
  });

  it("returns empty when nothing usable can be made from the name", () => {
    expect(suggestOutletUsername("")).toBe("");
    expect(suggestOutletUsername("!!!")).toBe("");
    expect(suggestOutletUsername(null)).toBe("");
  });

  it("caps the suggestion at 30 characters", () => {
    expect(suggestOutletUsername("A very long outlet name that goes on and on")).toHaveLength(30);
  });
});

describe("dish prices", () => {
  it("normalises typed prices to ₹ text", () => {
    expect(normalizeDishPrice("₹229")).toBe("₹229");
    expect(normalizeDishPrice("229")).toBe("₹229");
    expect(normalizeDishPrice("Rs 1,299")).toBe("₹1,299");
  });

  it("rejects empty and zero prices", () => {
    expect(normalizeDishPrice("")).toBeNull();
    expect(normalizeDishPrice("₹0")).toBeNull();
    expect(normalizeDishPrice("free")).toBeNull();
  });

  it("keeps paise instead of folding them into the rupees", () => {
    // Printed menus write "199.00" — that is ₹199, not ₹19,900.
    expect(normalizeDishPrice("₹149.50")).toBe("₹149.50");
    expect(normalizeDishPrice("99.00")).toBe("₹99");
    expect(normalizeDishPrice("Rs 1,299.50")).toBe("₹1,299.50");
    expect(normalizeDishPrice("149.5")).toBe("₹149.50");
  });

  it("refuses a range instead of collapsing it into one wrong price", () => {
    expect(normalizeDishPrice("149-249")).toBeNull();
    expect(normalizeDishPrice("₹149 / ₹249")).toBeNull();
    expect(normalizeDishPrice("-229")).toBeNull();
  });

  it("reads the amount back as a number", () => {
    expect(dishPriceAmount("₹1,299")).toBe(1299);
    expect(dishPriceAmount("₹149.50")).toBe(149.5);
    expect(dishPriceAmount(null)).toBe(0);
  });
});

describe("validateFranchiseDish", () => {
  it("accepts a complete dish — the same shape the Add Dish form sends", () => {
    expect(
      validateFranchiseDish({
        name: "Veg Biryani",
        description: "With raita.",
        price: "229",
        category: "Breads & Rice",
      }),
    ).toEqual({
      ok: true,
      value: {
        name: "Veg Biryani",
        description: "With raita.",
        price: "₹229",
        image: null,
        imageUrls: [],
        category: "Breads & Rice",
        optionLabel: null,
        options: [],
        optionPrices: [],
      },
    });
  });

  it("keeps a seller-typed category instead of forcing Main Course", () => {
    const result = validateFranchiseDish({
      name: "Veg Biryani",
      price: "229",
      category: "Noodles",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.category).toBe("Noodles");
  });

  it("accepts a dish with no price, like the single-restaurant form", () => {
    const result = validateFranchiseDish({ name: "Veg Biryani", price: "" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.price).toBe("");
  });

  it("saves a decimal price at its real value, and refuses a range", () => {
    const decimal = validateFranchiseDish({ name: "Veg Biryani", price: "199.00" });
    expect(decimal.ok).toBe(true);
    if (decimal.ok) expect(decimal.value.price).toBe("₹199");
    const range = validateFranchiseDish({ name: "Veg Biryani", price: "149-249" });
    expect(range.ok).toBe(false);
    if (!range.ok) expect(range.error).toContain("one price");
  });

  it("rejects a missing name and a bad image link", () => {
    expect(validateFranchiseDish({ name: " ", price: "229" }).ok).toBe(false);
    expect(
      validateFranchiseDish({ name: "Veg Biryani", price: "229", image: "example.com/x.jpg" }).ok,
    ).toBe(false);
  });

  it("keeps one option with a price per choice, dropping nameless choices", () => {
    const result = validateFranchiseDish({
      name: "Veg Biryani",
      price: "229",
      optionLabel: "Size",
      options: ["Half", " ", "Full", "Half"],
      optionPrices: ["129", "", "229"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.optionLabel).toBe("Size");
      expect(result.value.options).toEqual(["Half", "Full"]);
      expect(result.value.optionPrices).toEqual(["129", "229"]);
    }
  });

  it("drops the option entirely when no choice has a name", () => {
    const result = validateFranchiseDish({
      name: "Veg Biryani",
      price: "229",
      optionLabel: "Size",
      options: [" ", ""],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.optionLabel).toBe(null);
      expect(result.value.options).toEqual([]);
      expect(result.value.optionPrices).toEqual([]);
    }
  });
});

describe("price overrides and publish rows", () => {
  const dishes: FranchiseMasterDish[] = [
    {
      id: "d1",
      name: "Veg Biryani",
      description: "",
      price: "₹229",
      image: "/examples/spice-veg-biryani-800.webp",
      imageUrls: ["/examples/spice-veg-biryani-800.webp"],
      category: "Breads & Rice",
      optionLabel: "Size",
      options: ["Half", "Full"],
      optionPrices: ["129", "229"],
      position: 1,
    },
    {
      id: "d2",
      name: "Butter Naan",
      description: "",
      price: "₹59",
      image: null,
      imageUrls: [],
      category: "Breads & Rice",
      optionLabel: null,
      options: [],
      optionPrices: [],
      position: 0,
    },
  ];

  it("uses the master price unless an outlet overrides it", () => {
    const overrides = [{ dishId: "d1", outletUserId: "u-plaza", price: "₹238" }];
    expect(outletDishPrice("₹229", overrides, "d1", "u-plaza")).toBe("₹238");
    expect(outletDishPrice("₹229", overrides, "d1", "u-other")).toBe("₹229");
    expect(outletDishPrice("₹229", overrides, "d2", "u-plaza")).toBe("₹229");
  });

  it("builds one publish row per master dish, in position order, with the override applied", () => {
    const overrides = [{ dishId: "d1", outletUserId: "u-plaza", price: "₹238" }];
    const rows = publishRowsForOutlet(dishes, overrides, "u-plaza");
    expect(rows.map((r) => r.title)).toEqual(["Butter Naan", "Veg Biryani"]);
    expect(rows[1].price).toBe("₹238");
    expect(rows[1].imageUrls).toEqual(["/examples/spice-veg-biryani-800.webp"]);
    expect(rows[0].imageUrls).toEqual([]);
    expect(rows[1].optionLabel).toBe("Size");
    expect(rows[1].options).toEqual(["Half", "Full"]);
    expect(rows[1].optionPrices).toEqual(["129", "229"]);
    expect(rows[0].optionLabel).toBe(null);
    expect(publishRowsForOutlet(dishes, overrides, "u-other")[1].price).toBe("₹229");
  });
});

describe("outlet status", () => {
  it("paying beats live beats linked", () => {
    expect(franchiseOutletStatus({ liveDishCount: 0, coveredByFranchiseBill: false })).toBe(
      "linked",
    );
    expect(franchiseOutletStatus({ liveDishCount: 8, coveredByFranchiseBill: false })).toBe("live");
    expect(franchiseOutletStatus({ liveDishCount: 8, coveredByFranchiseBill: true })).toBe(
      "paying",
    );
    expect(franchiseOutletStatusLabel("paying")).toBe("Paying via franchise bill");
  });
});

describe("billing state", () => {
  it("maps the stored status", () => {
    expect(franchiseBillingState("active")).toBe("active");
    expect(franchiseBillingState("cancelled")).toBe("cancelled");
    expect(franchiseBillingState(null)).toBe("none");
    expect(franchiseBillingState("created")).toBe("none");
  });
});

describe("menu preview grouping and outlet menus", () => {
  const previewDish = (over: Partial<MenuPreviewDish> & { name: string }): MenuPreviewDish => ({
    id: over.name,
    description: "",
    price: "₹99",
    image: null,
    category: "Main Course",
    position: 0,
    source: "master",
    ...over,
  });

  it("groups by category in master-menu order, unknown categories last", () => {
    const groups = groupMenuDishesByCategory([
      previewDish({ name: "Gulab Jamun", category: "Desserts", position: 2 }),
      previewDish({ name: "Veg Biryani", category: "Breads & Rice", position: 0 }),
      previewDish({ name: "Paneer Tikka", category: "Starters", position: 1 }),
      previewDish({ name: "House Special", category: "Chef's Picks", position: 3 }),
    ]);
    expect(groups.map((g) => g.category)).toEqual([
      "Starters",
      "Breads & Rice",
      "Desserts",
      "Chef's Picks",
    ]);
    expect(groups[0].dishes.map((d) => d.name)).toEqual(["Paneer Tikka"]);
  });

  it("an outlet's menu is master dishes with overrides plus its own dishes", () => {
    const master: FranchiseMasterDish[] = [
      {
        id: "d1",
        name: "Veg Biryani",
        description: "",
        price: "₹229",
        image: null,
        category: "Breads & Rice",
        position: 0,
      },
    ];
    const rows = outletMenuPreviewDishes(
      master,
      [{ dishId: "d1", outletUserId: "u-plaza", price: "₹249" }],
      "u-plaza",
      [
        {
          id: "own-1",
          name: "Bandra Special Thali",
          description: "",
          price: "₹299",
          image: null,
          category: "Main Course",
          position: 1,
        },
      ],
    );
    expect(rows.map((r) => [r.name, r.price, r.source])).toEqual([
      ["Veg Biryani", "₹249", "master"],
      ["Bandra Special Thali", "₹299", "outlet"],
    ]);
  });

  it("another outlet sees the master price and none of this outlet's dishes", () => {
    const master: FranchiseMasterDish[] = [
      {
        id: "d1",
        name: "Veg Biryani",
        description: "",
        price: "₹229",
        image: null,
        category: "Breads & Rice",
        position: 0,
      },
    ];
    const rows = outletMenuPreviewDishes(
      master,
      [{ dishId: "d1", outletUserId: "u-plaza", price: "₹249" }],
      "u-other",
      [],
    );
    expect(rows).toEqual([
      expect.objectContaining({ name: "Veg Biryani", price: "₹229", source: "master" }),
    ]);
  });

  it("publish rows contain only master dishes — outlet dishes are never in them", () => {
    const rows = publishRowsForOutlet(
      [
        {
          id: "d1",
          name: "Veg Biryani",
          description: "",
          price: "₹229",
          image: null,
          category: "Breads & Rice",
          position: 0,
        },
      ],
      [],
      "u-plaza",
    );
    // An outlet's own dish has no franchise_dish_id, so it can
    // never appear in a publish — a republish rebuilds master
    // rows only and leaves the outlet's own dishes alone.
    expect(rows.map((r) => r.dishId)).toEqual(["d1"]);
    expect(rows.every((r) => r.dishId.startsWith("d"))).toBe(true);
  });
});

describe("isMissingFranchiseTableError", () => {
  it("detects a missing franchise table", () => {
    expect(
      isMissingFranchiseTableError({
        code: "42P01",
        message: 'relation "public.franchises" does not exist',
      }),
    ).toBe(true);
    expect(
      isMissingFranchiseTableError({
        message: 'Could not find the table "public.franchise_dishes" in the schema cache',
      }),
    ).toBe(true);
  });

  it("does not treat other errors as missing tables", () => {
    expect(isMissingFranchiseTableError(null)).toBe(false);
    expect(isMissingFranchiseTableError({ code: "23505", message: "duplicate key value" })).toBe(
      false,
    );
  });
});

describe("outletMenuItems", () => {
  const master = [
    { id: "d1", position: 0 },
    { id: "d2", position: 1 },
    { id: "d3", position: 2 },
  ];

  it("starts every outlet with the full master menu, visible, in master order", () => {
    expect(outletMenuItems(master, [])).toEqual([
      { dishId: "d1", position: 0, hidden: false },
      { dishId: "d2", position: 1, hidden: false },
      { dishId: "d3", position: 2, hidden: false },
    ]);
  });

  it("keeps a removed dish flagged hidden and a reorder in place", () => {
    const rows = [
      { dishId: "d1", position: 1, enabled: true },
      { dishId: "d2", position: 0, enabled: false },
      { dishId: "d3", position: 2, enabled: true },
    ];
    expect(outletMenuItems(master, rows)).toEqual([
      { dishId: "d2", position: 0, hidden: true },
      { dishId: "d1", position: 1, hidden: false },
      { dishId: "d3", position: 2, hidden: false },
    ]);
  });

  it("a dish with no row yet starts visible in master order", () => {
    const rows = [{ dishId: "d1", position: 0, enabled: true }];
    expect(outletMenuItems(master, rows)).toEqual([
      { dishId: "d1", position: 0, hidden: false },
      { dishId: "d2", position: 1, hidden: false },
      { dishId: "d3", position: 2, hidden: false },
    ]);
  });
});

describe("validateBulkFranchiseDishes", () => {
  const dish = (name: string) => ({
    name,
    description: "AI drafted description.",
    price: "249",
    imageUrls: ["https://example.com/dish.jpg"],
    category: "Starters",
  });

  it("validates every dish with the dish-by-dish rules", () => {
    const result = validateBulkFranchiseDishes([dish("Paneer Tikka"), dish("Chicken 65")]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.values.map((d) => d.name)).toEqual(["Paneer Tikka", "Chicken 65"]);
      expect(result.values[0].price).toBe("₹249");
      expect(result.values[0].imageUrls).toEqual(["https://example.com/dish.jpg"]);
    }
  });

  it("rejects the whole batch when one dish is invalid", () => {
    const result = validateBulkFranchiseDishes([dish("Paneer Tikka"), dish("  ")]);
    expect(result.ok).toBe(false);
  });

  it("accepts a full menu over 20 dishes, rejects empty and over the 200 safety cap", () => {
    // Mukesh 2026-12-16: no 20-dish limit for Create menu from photo.
    const fullMenu = Array.from({ length: 60 }, (_, i) => dish(`Dish ${i + 1}`));
    expect(validateBulkFranchiseDishes(fullMenu).ok).toBe(true);
    expect(validateBulkFranchiseDishes([]).ok).toBe(false);
    const tooMany = Array.from({ length: 201 }, (_, i) => dish(`Dish ${i + 1}`));
    expect(validateBulkFranchiseDishes(tooMany).ok).toBe(false);
  });
});
