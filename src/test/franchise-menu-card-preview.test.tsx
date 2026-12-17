import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FranchiseMenuPreview } from "@/components/FranchiseMenuPreview";
import type { MenuPreviewDish } from "@/lib/franchise";

const DISH: MenuPreviewDish = {
  id: "d1",
  name: "Paneer Tikka",
  description: "Charred cottage cheese",
  price: "249",
  image: "https://example.com/paneer.jpg",
  imageUrls: ["https://example.com/paneer.jpg"],
  category: "Starters",
  source: "master",
} as MenuPreviewDish;

describe("Preview — menu card look (Mukesh 2026-12-13)", () => {
  it("hero menu top shows brand name only, never the outlet name", () => {
    render(
      <FranchiseMenuPreview
        hero
        brandName="Curry House Co."
        franchiseName="Andheri West"
        dishes={[DISH]}
        heading="Menu card — Curry House Co., as customers see it"
      />,
    );
    expect(
      screen.getByRole("heading", { name: /Menu card — Curry House Co\./ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/menu card customers see for Curry House Co\./)).toBeInTheDocument();
    // Outlet name must not appear anywhere on the menu card.
    expect(screen.queryByText(/Andheri West/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Curry House Co\./).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Paneer Tikka/).length).toBeGreaterThan(0);
    expect(screen.getByText("Add")).toBeInTheDocument();
    expect(screen.queryByText("Saved order")).not.toBeInTheDocument();
    // One category only: no tab row, exactly as customers see it.
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("shows the dish food photo in the menu card preview", () => {
    const { container } = render(
      <FranchiseMenuPreview hero brandName="Curry House Co." franchiseName="Andheri West" dishes={[DISH]} />,
    );
    const img = container.querySelector('img[src="https://example.com/paneer.jpg"]');
    expect(img).not.toBeNull();
    // Preview frame photos load eagerly — lazy loading inside
    // the nested phone-frame scroller can leave them blank.
    expect(img).toHaveAttribute("loading", "eager");
  });

  it("shows the photo when only the legacy image field is set", () => {
    const legacy = { ...DISH, imageUrls: [] } as MenuPreviewDish;
    const { container } = render(
      <FranchiseMenuPreview hero franchiseName="Andheri West" dishes={[legacy]} />,
    );
    expect(container.querySelector('img[src="https://example.com/paneer.jpg"]')).not.toBeNull();
  });

  it("shows dish variations and their prices, as customers see them", () => {
    const withSizes: MenuPreviewDish = {
      ...DISH,
      price: "₹149",
      optionLabel: "Size",
      options: ["Half", "Full"],
      optionPrices: ["₹149", "₹249"],
    };
    render(
      <FranchiseMenuPreview hero brandName="Curry House Co." franchiseName="Andheri West" dishes={[withSizes]} />,
    );
    // Card front summary + lowest-price label, same as live menu.
    expect(screen.getByText("Size: Half ₹149 · Full ₹249")).toBeInTheDocument();
    expect(screen.getByText("₹149 onwards")).toBeInTheDocument();
  });

  it("Preview shows All/Starters/Main Course tabs and filters, Profile OFF hides them", () => {
    const main: MenuPreviewDish = {
      ...DISH,
      id: "d2",
      name: "Butter Chicken",
      category: "Main Course",
    };
    const { rerender } = render(
      <FranchiseMenuPreview hero brandName="Being" franchiseName="Being2" dishes={[DISH, main]} />,
    );
    expect(screen.getByRole("tab", { name: "All" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Starters" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Main Course" }));
    expect(screen.getByText(/Butter Chicken/)).toBeInTheDocument();
    expect(screen.queryByText(/Paneer Tikka/)).not.toBeInTheDocument();
    rerender(
      <FranchiseMenuPreview
        hero
        brandName="Being"
        franchiseName="Being2"
        dishes={[DISH, main]}
        showCategoryTabs={false}
      />,
    );
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByText(/Paneer Tikka/)).toBeInTheDocument();
    expect(screen.getByText(/Butter Chicken/)).toBeInTheDocument();
  });

  it("List look, locked outlet and hidden free items match live", () => {
    const { rerender } = render(
      <FranchiseMenuPreview hero brandName="Being" franchiseName="Being2" dishes={[DISH]} menuLook="list" username="being2" hiddenCount={3} />,
    );
    expect(screen.getByLabelText("Menu list")).toBeInTheDocument();
    expect(screen.getByText(/customers see the first 5 items/)).toBeInTheDocument();
    rerender(
      <FranchiseMenuPreview hero brandName="Being" franchiseName="Being2" dishes={[DISH]} locked />,
    );
    expect(screen.getAllByText(/menu coming soon/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Paneer Tikka/)).not.toBeInTheDocument();
  });

  it("empty menu card explains where to add dishes", () => {
    render(<FranchiseMenuPreview hero franchiseName="Andheri West" dishes={[]} />);
    expect(screen.getByText(/No dishes on this menu card yet/)).toBeInTheDocument();
  });
});
