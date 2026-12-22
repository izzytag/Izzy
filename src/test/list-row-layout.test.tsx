import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";

// Mukesh screenshot 2026-12-22: List look rows in the owner Preview
// frame squeezed dish text into letter-by-letter wraps because the
// price and + Add pill sat side by side on the right. The row now
// stacks price above Add in one narrow column and gives the text
// the flexible width.
const MENU: PublicData = {
  display_name: "Love me",
  username: "loveme",
  bio: null,
  category: "Restaurant",
  avatar_url: null,
  socials: { menu_look: "list" },
  whatsapp: null,
  shop_type: "menu",
  upi_id: null,
  links: [
    { id: "1", title: "Chole Bhature", url: "", kind: "product", price: "₹239", description: "A plate featuring spiced chickpeas with fluffy fried bread", image_urls: [], category: "Main Course" },
    { id: "2", title: "Double Cheese Burger", url: "", kind: "product", price: "₹189", description: "A tall burger with two cheese slices", image_urls: [], category: "Main Course" },
    { id: "3", title: "Cheesy Pizza", url: "", kind: "product", price: "₹299", description: "A slice of pizza loaded with cheese", image_urls: [], category: "Main Course" },
  ],
};

describe("List look row layout (2026-12-22)", () => {
  it("text column is flexible, price stacks above Add in one right column", () => {
    const { container } = render(
      <PublicProfile data={MENU} theme="light" showBranding={false} compact />,
    );
    const rows = container.querySelectorAll('ul[aria-label="Menu list"] > li');
    expect(rows.length).toBe(3);
    for (const row of rows) {
      const textButton = row.querySelector("button");
      expect(textButton?.className).toContain("min-w-0");
      expect(textButton?.className).toContain("flex-1");
      // Price and Add share one stacked right column, not two
      // side-by-side flex items eating the text width.
      const add = [...row.querySelectorAll("button, span")].find((el) => el.textContent?.trim() === "+ Add");
      const price = [...row.querySelectorAll("p")].find((el) => el.textContent?.startsWith("₹"));
      expect(add).toBeTruthy();
      expect(price).toBeTruthy();
      expect(add?.parentElement).toBe(price?.parentElement);
      expect(add?.parentElement?.className).toContain("flex-col");
      expect(add?.parentElement?.className).toContain("shrink-0");
      // Category stays on one line.
      const category = [...row.querySelectorAll("p")].find((el) => el.textContent === "Main Course");
      expect(category?.className).toContain("truncate");
    }
    expect(screen.getByText("Double Cheese Burger")).toBeTruthy();
    expect(screen.getByText("Cheesy Pizza")).toBeTruthy();
  });

  it("customer QR menu (non-compact) uses the same row", () => {
    const { container } = render(
      <PublicProfile data={MENU} theme="light" showBranding={false} />,
    );
    const rows = container.querySelectorAll('ul[aria-label="Menu list"] > li');
    expect(rows.length).toBe(3);
    const add = screen.getByRole("button", { name: "Add Cheesy Pizza" });
    expect(add.parentElement?.className).toContain("flex-col");
  });
});
