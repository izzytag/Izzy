import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CataloguePhotos } from "@/components/CatalogueEditor";
import { buildProductData } from "@/components/ProductFormPopup";

describe("buildProductData", () => {
  it("trims fields and saves empty price/description as null", () => {
    const data = buildProductData({
      title: "  Chocolate Cake  ", price: " ", desc: "", images: [], category: "", optionLabel: "", options: [], optionPrices: [],
    });
    expect(data.title).toBe("Chocolate Cake");
    expect(data.price).toBeNull();
    expect(data.description).toBeNull();
    expect(data.category).toBeNull();
    expect(data.option_label).toBeNull();
    expect(data.options).toEqual([]);
  });

  it("drops buyer options when no option name is given", () => {
    const data = buildProductData({
      title: "Kurti", price: "₹999", desc: "", images: [], category: "Clothes", optionLabel: " ", options: ["S", "M"], optionPrices: ["₹899", "₹999"],
    });
    expect(data.option_label).toBeNull();
    expect(data.options).toEqual([]);
  });

  it("keeps sanitized options when an option name is given", () => {
    const data = buildProductData({
      title: "Kurti", price: "₹999", desc: "", images: ["/a.jpg"], category: "Clothes", optionLabel: "Size", options: ["S", "M", "S"], optionPrices: ["₹899", "₹999", "₹899"],
    });
    expect(data.option_label).toBe("Size");
    expect(data.options).toEqual(["S", "M"]);
    expect(data.option_prices).toEqual(["₹899", "₹999"]);
    expect(data.image_urls).toEqual(["/a.jpg"]);
  });

  it("falls back to the base price for a blank or unusable variation price", () => {
    const data = buildProductData({
      title: "Biryani", price: "₹299", desc: "", images: [], category: "Food & bakery", optionLabel: "Portion", options: ["Half", "Full"], optionPrices: ["", "abc"],
    });
    expect(data.option_prices).toEqual(["₹299", "₹299"]);
  });
});

describe("photo uploader", () => {
  it("shows one big Add photos button when there are no photos", () => {
    render(<CataloguePhotos userId="u1" images={[]} onImages={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Add photos/ })).toBeInTheDocument();
    expect(screen.getByText(/Up to 4 photos/)).toBeInTheDocument();
  });

  it("shows the first photo as the cover with a remove button per photo", () => {
    const onImages = vi.fn();
    render(<CataloguePhotos userId="u1" images={["/cover.jpg", "/two.jpg"]} onImages={onImages} />);
    expect(screen.getByText("Cover photo")).toBeInTheDocument();
    expect(screen.getByText("Cover photo — shown first on your shop.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove photo 1" }));
    expect(onImages).toHaveBeenCalledWith(["/two.jpg"]);
  });
});
