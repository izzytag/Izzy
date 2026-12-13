import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CatalogueCard, type CatalogueItem } from "@/components/CatalogueCard";
import { CartSheet } from "@/components/WhatsAppCart";
import type { CartEntry } from "@/lib/cart";

const BIRYANI: CatalogueItem = {
  id: "1",
  title: "Chicken Biryani",
  price: "₹299",
  option_label: "Portion",
  options: ["Half", "Full"],
  option_prices: ["₹199", "₹299"],
};

describe("variation prices on the storefront", () => {
  it("shows the lowest variation price with onwards on the card front", () => {
    render(<CatalogueCard item={BIRYANI} whatsapp={null} pageUrl="https://izzytag.shop/demo" />);
    expect(screen.getByText("₹199 onwards")).toBeInTheDocument();
  });

  it("shows size choices with prices on the card front, before opening the dish", () => {
    const pizza: CatalogueItem = {
      id: "2",
      title: "Pizza",
      price: "₹299",
      option_label: "Size",
      options: ["Small", "Medium", "Large"],
      option_prices: ["₹199", "₹299", "₹399"],
    };
    render(<CatalogueCard item={pizza} whatsapp={null} pageUrl="https://izzytag.shop/being" menuMode />);
    expect(screen.getByText("₹199 onwards")).toBeInTheDocument();
    expect(screen.getByText("Size: Small ₹199 · Medium ₹299 · Large ₹399")).toBeInTheDocument();
  });

  it("shows each variation with its price in the product view and follows the selection", () => {
    render(<CatalogueCard item={BIRYANI} whatsapp={null} pageUrl="https://izzytag.shop/demo" onAddToCart={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /View Chicken Biryani/ }));
    expect(screen.getByRole("button", { name: "Half — ₹199" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Full — ₹299" }));
    // The big price now shows the Full price (the pin behind the
    // dialog still carries the onwards label).
    expect(screen.getAllByText("₹299").length).toBeGreaterThan(0);
  });

  it("adds the chosen variation's price to the cart", () => {
    const onAddToCart = vi.fn();
    render(<CatalogueCard item={BIRYANI} whatsapp={null} pageUrl="https://izzytag.shop/demo" onAddToCart={onAddToCart} />);
    fireEvent.click(screen.getByRole("button", { name: /View Chicken Biryani/ }));
    fireEvent.click(screen.getByRole("button", { name: "Half — ₹199" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(onAddToCart).toHaveBeenCalledWith(BIRYANI, "Half", 1);
  });

  it("keeps the plain price when variations have no prices of their own", () => {
    render(<CatalogueCard item={{ ...BIRYANI, option_prices: [] }} whatsapp={null} pageUrl="https://izzytag.shop/demo" />);
    expect(screen.getByText("₹299")).toBeInTheDocument();
    expect(screen.queryByText(/onwards/)).not.toBeInTheDocument();
  });
});

describe("menu mode saved order", () => {
  const ENTRIES: CartEntry[] = [
    { key: "1|Half", id: "1", title: "Chicken Biryani (Portion: Half)", price: "₹199", quantity: 2 },
  ];

  it("still shows no prices and no total in menu mode", () => {
    render(
      <CartSheet
        open
        onClose={vi.fn()}
        entries={ENTRIES}
        onQuantity={vi.fn()}
        onRemove={vi.fn()}
        whatsapp={null}
        shopName="Spice Route"
        pageUrl="https://izzytag.shop/demo/spice-route"
        menuMode
      />,
    );
    expect(screen.getByText(/Chicken Biryani/)).toBeInTheDocument();
    expect(screen.queryByText(/₹199/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Total/)).not.toBeInTheDocument();
  });
});
