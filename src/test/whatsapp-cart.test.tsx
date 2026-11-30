import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { bagMessage, bagTotal, waBagLink } from "@/lib/themes";
import type { CartEntry } from "@/lib/cart";
import { CartButton, CartSheet } from "@/components/WhatsAppCart";
import { CatalogueCard } from "@/components/CatalogueCard";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";

describe("bagMessage", () => {
  it("lists every item with quantity, unit price, line total and grand total", () => {
    const msg = bagMessage(
      [
        { title: "Chocolate cake", quantity: 2, price: "₹499" },
        { title: "Sourdough loaf", quantity: 1, price: "₹199" },
      ],
      { shopName: "Cake Factory" },
    );
    expect(msg).toContain("Hi! I'd like to place an order from Cake Factory's izzy shop.");
    expect(msg).toContain('1. "Chocolate cake" × 2 — ₹499 each — ₹998');
    expect(msg).toContain('2. "Sourdough loaf" × 1 — ₹199 each — ₹199');
    expect(msg).toContain("Total: ₹1,197");
  });

  it("keeps unpriced lines out of the total and shows stored price text as-is", () => {
    const msg = bagMessage([
      { title: "Custom hamper", quantity: 1, price: "Price on request" },
      { title: "Cookies", quantity: 3, price: null },
    ]);
    expect(msg).toContain('1. "Custom hamper" × 1 — Price on request');
    expect(msg).toContain('2. "Cookies" × 3');
    expect(msg).not.toContain("Total:");
  });

  it("waBagLink encodes the full message into the wa.me link", () => {
    const url = waBagLink("919999999999", [{ title: "Cake", quantity: 1, price: "₹499" }], {
      shopName: "Cake Factory",
    });
    expect(url.startsWith("https://wa.me/919999999999?text=")).toBe(true);
    const text = decodeURIComponent(url.split("?text=")[1] ?? "");
    expect(text).toContain('1. "Cake" × 1 — ₹499 each — ₹499');
    expect(text).toContain("Total: ₹499");
  });

  it("bagTotal sums only lines with usable prices", () => {
    expect(
      bagTotal([
        { title: "A", quantity: 2, price: "₹100" },
        { title: "B", quantity: 1, price: null },
      ]),
    ).toBe("₹200");
    expect(bagTotal([{ title: "B", quantity: 1, price: null }])).toBeNull();
  });
});

const ENTRIES: CartEntry[] = [
  { key: "1|", id: "1", title: "Chocolate cake", price: "₹499", quantity: 2 },
  { key: "2|", id: "2", title: "Sourdough loaf", price: "₹199", quantity: 1 },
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
      shopName="Cake Factory"
      pageUrl="https://izzytag.shop/cakefactory"
      {...overrides}
    />,
  );
}

describe("CartSheet", () => {
  it("shows lines, line totals, grand total and the WhatsApp order link", () => {
    renderSheet();
    expect(screen.getByText("Your cart")).toBeTruthy();
    expect(screen.getByText("₹998")).toBeTruthy();
    expect(screen.getByText("₹1,197")).toBeTruthy();
    const order = screen.getByRole("link", { name: /Order on WhatsApp/ });
    const text = decodeURIComponent((order.getAttribute("href") ?? "").split("?text=")[1] ?? "");
    expect(text).toContain('1. "Chocolate cake" × 2 — ₹499 each — ₹998');
    expect(text).toContain("Total: ₹1,197");
  });

  it("steppers and remove call back with the entry key", () => {
    const onQuantity = vi.fn();
    const onRemove = vi.fn();
    renderSheet({ onQuantity, onRemove });
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity of Chocolate cake" }));
    expect(onQuantity).toHaveBeenCalledWith("1|", 3);
    fireEvent.click(screen.getByRole("button", { name: "Decrease quantity of Chocolate cake" }));
    expect(onQuantity).toHaveBeenCalledWith("1|", 1);
    fireEvent.click(screen.getByRole("button", { name: "Remove Sourdough loaf from cart" }));
    expect(onRemove).toHaveBeenCalledWith("2|");
  });

  it("records an order click per item when sending", () => {
    const onOrderClick = vi.fn();
    renderSheet({ onOrderClick });
    fireEvent.click(screen.getByRole("link", { name: /Order on WhatsApp/ }));
    expect(onOrderClick).toHaveBeenCalledWith("1");
    expect(onOrderClick).toHaveBeenCalledWith("2");
  });

  it("in demo mode shows the message preview and routes to signup instead of WhatsApp", () => {
    renderSheet({ whatsapp: null, pageUrl: "https://izzytag.shop/demo", demoMode: true });
    expect(screen.getByText(/1\. "Chocolate cake" × 2/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Create your own shop" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Order on WhatsApp/ })).toBeNull();
  });

  it("shows an empty state with no order action", () => {
    renderSheet({ entries: [] });
    expect(screen.getByText(/Your cart is empty/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Order on WhatsApp/ })).toBeNull();
  });

  it("renders nothing when closed", () => {
    renderSheet({ open: false });
    expect(screen.queryByText("Your cart")).toBeNull();
  });
});

describe("CartButton", () => {
  it("shows the item count and opens the cart", () => {
    const onOpen = vi.fn();
    render(<CartButton entries={ENTRIES} onOpen={onOpen} />);
    const button = screen.getByRole("button", { name: "View cart, 3 items" });
    expect(button.textContent).toContain("3");
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalled();
  });

  it("shows no badge when empty", () => {
    render(<CartButton entries={[]} onOpen={vi.fn()} />);
    expect(screen.getByRole("button", { name: "View cart" }).textContent).toBe("");
  });
});

const ITEM = {
  id: "9",
  title: "Cookies",
  kind: "product",
  price: "₹149",
  description: null,
  image_urls: [],
  category: null,
  option_label: "Pack size",
  options: ["250g", "500g"],
};

describe("CatalogueCard cart action", () => {
  it("adds with the chosen option and quantity", () => {
    const onAddToCart = vi.fn();
    render(
      <CatalogueCard item={ITEM} whatsapp="919999999999" shopName="Cake Factory" pageUrl="https://izzytag.shop/cakefactory" onAddToCart={onAddToCart} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View Cookies" }));
    fireEvent.click(screen.getByRole("button", { name: "500g" }));
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(onAddToCart).toHaveBeenCalledWith(ITEM, "500g", 2);
    expect(screen.getByRole("button", { name: /Added to cart/ })).toBeTruthy();
  });

  it("blocks the add until an option is chosen", () => {
    const onAddToCart = vi.fn();
    render(
      <CatalogueCard item={ITEM} whatsapp="919999999999" shopName="Cake Factory" pageUrl="https://izzytag.shop/cakefactory" onAddToCart={onAddToCart} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View Cookies" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(onAddToCart).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Please choose a pack size first");
    fireEvent.click(screen.getByRole("button", { name: "250g" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(onAddToCart).toHaveBeenCalledWith(ITEM, "250g", 1);
  });

  it("adds without an option when the product has none, beside the single-item order", () => {
    const onAddToCart = vi.fn();
    const plain = { ...ITEM, option_label: null, options: [] };
    render(
      <CatalogueCard item={plain} whatsapp="919999999999" shopName="Cake Factory" pageUrl="https://izzytag.shop/cakefactory" onAddToCart={onAddToCart} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View Cookies" }));
    expect(screen.getByRole("button", { name: /Order on WhatsApp/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(onAddToCart).toHaveBeenCalledWith(plain, "", 1);
  });

  it("hides Add to cart when no cart handler is provided", () => {
    render(
      <CatalogueCard item={ITEM} whatsapp="919999999999" shopName="Cake Factory" pageUrl="https://izzytag.shop/cakefactory" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "View Cookies" }));
    expect(screen.queryByRole("button", { name: /Add to cart/ })).toBeNull();
  });
});

const SHOP: PublicData = {
  display_name: "Cake Factory",
  username: "cakefactory",
  bio: "Fresh cakes daily",
  category: "Bakery",
  avatar_url: null,
  socials: {},
  whatsapp: "919999999999",
  upi_id: null,
  links: [
    { id: "1", title: "Chocolate cake", url: "", kind: "product", price: "₹499", image_urls: [] },
    { id: "2", title: "Sourdough loaf", url: "", kind: "product", price: "₹199", image_urls: [] },
  ],
};

describe("PublicProfile storefront header + cart", () => {
  it("renders the compact header with shop name and cart button, and no floating WhatsApp button", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    expect(screen.getByRole("heading", { name: "Cake Factory" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View cart" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Chat on WhatsApp" })).toBeNull();
  });

  it("adds products to the cart and sends them together on WhatsApp", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View Chocolate cake" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "View cart, 1 item" }));
    expect(screen.getByText("Your cart")).toBeTruthy();
    const order = screen.getByRole("link", { name: /Order on WhatsApp/ });
    const text = decodeURIComponent((order.getAttribute("href") ?? "").split("?text=")[1] ?? "");
    expect(text).toContain('1. "Chocolate cake" × 1 — ₹499 each — ₹499');
  });

  it("persists the cart per shop on the buyer's phone", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View Sourdough loaf" }));
    fireEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    const saved = window.localStorage.getItem("izzy-cart-cakefactory");
    expect(saved).toContain("Sourdough loaf");
  });

  it("compact previews get no cart", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} compact />);
    expect(screen.queryByRole("button", { name: /View cart/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "Cake Factory" })).toBeTruthy();
  });
});
