import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PublicProfile, type PublicData } from "@/components/PublicProfile";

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
    { id: "1", title: "Chocolate cake", url: "", kind: "product", price: "₹499", image_urls: [], category: "Cakes" },
    { id: "2", title: "Sourdough loaf", url: "", kind: "product", price: "₹199", image_urls: [], category: "Breads" },
    { id: "3", title: "Vanilla cake", url: "", kind: "product", price: "₹399", image_urls: [], category: "Cakes" },
    { id: "4", title: "Gift hamper", url: "", kind: "product", price: "₹999", image_urls: [], category: null },
  ],
};

describe("PublicProfile category tabs", () => {
  it("shows All + one tab per category when the shop has 2+ categories", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    expect(screen.getByRole("tab", { name: "All" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Cakes" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Breads" })).toBeTruthy();
    // All is selected by default and every product shows.
    expect(screen.getByRole("tab", { name: "All" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: "View Chocolate cake" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Gift hamper" })).toBeTruthy();
  });

  it("tapping a tab filters the grid to that category", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} />);
    fireEvent.click(screen.getByRole("tab", { name: "Cakes" }));
    expect(screen.getByRole("tab", { name: "Cakes" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: "View Chocolate cake" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Vanilla cake" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "View Sourdough loaf" })).toBeNull();
    // Uncategorised products appear only under All.
    expect(screen.queryByRole("button", { name: "View Gift hamper" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "All" }));
    expect(screen.getByRole("button", { name: "View Gift hamper" })).toBeTruthy();
  });

  it("renders no tab row when the shop has fewer than two categories", () => {
    const oneCategory: PublicData = {
      ...SHOP,
      links: SHOP.links.map((l) => ({ ...l, category: "Cakes" })),
    };
    render(<PublicProfile data={oneCategory} theme="light" showBranding={false} />);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByRole("button", { name: "View Chocolate cake" })).toBeTruthy();
  });

  it("renders no tab row in compact decorative previews", () => {
    render(<PublicProfile data={SHOP} theme="light" showBranding={false} compact />);
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("Preview tab (compact + categoryTabsInPreview) shows the same tabs and filters", () => {
    render(
      <PublicProfile data={SHOP} theme="light" showBranding={false} compact categoryTabsInPreview />,
    );
    expect(screen.getByRole("tab", { name: "All" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Breads" }));
    expect(screen.getByText("Sourdough loaf")).toBeTruthy();
    expect(screen.queryByText("Chocolate cake")).toBeNull();
  });

  it("Profile switch OFF hides tabs on live page and Preview, all items show", () => {
    const off: PublicData = { ...SHOP, socials: { show_category_tabs: "0" } };
    const { rerender } = render(<PublicProfile data={off} theme="light" showBranding={false} />);
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getByRole("button", { name: "View Chocolate cake" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Sourdough loaf" })).toBeTruthy();
    rerender(
      <PublicProfile data={off} theme="light" showBranding={false} compact categoryTabsInPreview />,
    );
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
