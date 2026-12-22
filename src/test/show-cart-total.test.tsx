import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { showCartTotalOf, withShowCartTotal } from "@/lib/profile-identity";
import type { CartEntry } from "@/lib/cart";
import { CartSheet } from "@/components/WhatsAppCart";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";

// Mukesh, 2026-12-22: owner toggle "Show cart total", default
// OFF. ON: customer cart shows dish price x quantity and the
// total. OFF: saved order as today, no prices, no total.
const ENTRIES: CartEntry[] = [
  { key: "1|", id: "1", title: "Paneer Tikka", price: "₹249", quantity: 2 },
  { key: "2|", id: "2", title: "Garlic Naan", price: "₹59", quantity: 1 },
];

function renderSheet(overrides: Partial<Parameters<typeof CartSheet>[0]> = {}) {
  return render(
    <CartSheet
      open
      onClose={vi.fn()}
      entries={ENTRIES}
      onQuantity={vi.fn()}
      onRemove={vi.fn()}
      whatsapp="919999999999"
      shopName="Spice Route"
      pageUrl="https://izzytag.shop/spiceroute"
      menuMode
      {...overrides}
    />,
  );
}

describe("Show cart total switch", () => {
  it("defaults OFF for old rows with no key", () => {
    expect(showCartTotalOf(null)).toBe(false);
    expect(showCartTotalOf({})).toBe(false);
    expect(showCartTotalOf({ show_cart_total: "0" })).toBe(false);
    expect(showCartTotalOf(withShowCartTotal({}, true))).toBe(true);
    expect(showCartTotalOf(withShowCartTotal({}, false))).toBe(false);
    // Preserves real social links and other switches.
    const next = withShowCartTotal({ instagram: "being", show_tag: "0" }, true);
    expect(next).toEqual({ instagram: "being", show_tag: "0", show_cart_total: "1" });
  });

  it("menu cart OFF: items and quantities only, no prices, no total", () => {
    renderSheet();
    expect(screen.getByText("Your order")).toBeTruthy();
    expect(screen.queryByText(/₹249/)).toBeNull();
    expect(screen.queryByText(/₹59/)).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText(/Order on WhatsApp/)).toBeNull();
  });

  it("menu cart ON: dish price each, line total and grand total ₹557", () => {
    renderSheet({ showCartTotal: true });
    expect(screen.getByText("₹249 each")).toBeTruthy();
    expect(screen.getByText("₹59 each")).toBeTruthy();
    expect(screen.getByText("₹498")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("₹557")).toBeTruthy();
    // Still a saved order — no WhatsApp checkout in menu mode.
    expect(screen.queryByText(/Order on WhatsApp/)).toBeNull();
    expect(screen.getByText(/Show it at the counter/)).toBeTruthy();
  });

  // Mukesh screenshot 2026-12-22: long dish names wrapped
  // letter-by-letter in the narrow name column. The row now
  // gives the name the flexible width, wraps by words, keeps
  // "₹299 each" on one line, and puts price/trash/stepper in
  // a compact right column.
  it.each([
    ["menu ON", { showCartTotal: true }],
    ["menu OFF", {}],
    ["shop", { menuMode: false }],
  ])("long dish names get flexible word-wrap width (%s)", (_label, overrides) => {
    renderSheet({
      ...overrides,
      entries: [
        { key: "1|", id: "1", title: "Cheesy Pizza", price: "₹299", quantity: 1 },
        { key: "2|", id: "2", title: "Double Cheese Burger", price: "₹189", quantity: 1 },
      ],
    });
    for (const title of ["Cheesy Pizza", "Double Cheese Burger"]) {
      const name = screen.getByText(title);
      expect(name.className).toContain("[word-break:normal]");
      expect(name.className).not.toContain("break-words");
      expect(name.parentElement?.className).toContain("flex-1");
      expect(name.parentElement?.className).toContain("min-w-0");
      const row = name.closest("li");
      expect(row?.className).toContain("items-start");
      // Compact pill stepper in the right column.
      const increase = screen.getByRole("button", { name: `Increase quantity of ${title}` });
      expect(increase.className).toContain("h-10");
      expect(increase.parentElement?.className).toContain("rounded-full");
      expect(screen.getByRole("button", { name: `Remove ${title} from cart` })).toBeTruthy();
    }
    if (_label !== "menu OFF") {
      expect(screen.getByText("₹299 each").className).toContain("whitespace-nowrap");
      expect(screen.getByText("₹488")).toBeTruthy();
    }
  });

  it("shop cart always shows prices and total, toggle or not", () => {
    renderSheet({ menuMode: false, showCartTotal: false });
    expect(screen.getByText("Your cart")).toBeTruthy();
    expect(screen.getByText("₹249 each")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("₹557")).toBeTruthy();
  });
});

const MENU_DATA: PublicData = {
  display_name: "Spice Route",
  username: "spiceroute",
  bio: null,
  avatar_url: null,
  socials: { show_cart_total: "1" },
  whatsapp: null,
  shop_type: "menu",
  upi_id: null,
  links: [
    {
      id: "1",
      title: "Paneer Tikka",
      url: "",
      kind: "product",
      price: "₹249",
      image_urls: [],
      category: "Starters",
    },
  ],
};

describe("PublicProfile cart total wiring", () => {
  it("owner Preview cart works and shows the total when the switch is ON", () => {
    render(
      <PublicProfile
        data={MENU_DATA}
        theme="light"
        showBranding={false}
        compact
        categoryTabsInPreview
        cartInPreview
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Paneer Tikka" }));
    fireEvent.click(screen.getByRole("button", { name: /View order/ }));
    expect(screen.getByText("Your order")).toBeTruthy();
    expect(screen.getByText("₹249 each")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
  });

  it("owner Preview cart hides prices and total when the switch is OFF", () => {
    render(
      <PublicProfile
        data={{ ...MENU_DATA, socials: {} }}
        theme="light"
        showBranding={false}
        compact
        categoryTabsInPreview
        cartInPreview
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Paneer Tikka" }));
    fireEvent.click(screen.getByRole("button", { name: /View order/ }));
    expect(screen.getByText("Your order")).toBeTruthy();
    expect(screen.queryByText("₹249 each")).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
  });
});
