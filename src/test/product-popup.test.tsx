import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const storageUpload = vi.hoisted(() => vi.fn(async () => ({ error: null as Error | null })));

vi.mock("@/lib/catalogue", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/catalogue")>();
  return {
    ...original,
    processCataloguePhoto: vi.fn(async () => new Blob(["jpeg"], { type: "image/jpeg" })),
  };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: storageUpload,
        createSignedUrl: vi.fn(async () => ({
          data: { signedUrl: "https://example.test/new-photo.jpg" },
          error: null,
        })),
      }),
    },
  },
}));

import { CataloguePhotos } from "@/components/CatalogueEditor";
import { buildProductData, ProductFormPopup } from "@/components/ProductFormPopup";
import type { LinkRow } from "@/components/DashboardLinkItem";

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

  it("keeps a photo removed mid-upload removed when the upload lands", async () => {
    let finishUpload!: (v: { error: Error | null }) => void;
    storageUpload.mockImplementationOnce(
      () => new Promise<{ error: Error | null }>((resolve) => { finishUpload = resolve; }),
    );
    function Harness() {
      const [images, setImages] = useState(["/cover.jpg", "/two.jpg"]);
      return <CataloguePhotos userId="u1" images={images} onImages={setImages} />;
    }
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Upload item photos"), {
      target: { files: [new File(["x"], "new.jpg", { type: "image/jpeg" })] },
    });
    await waitFor(() => expect(storageUpload).toHaveBeenCalled());
    // Remove the cover while the new photo is still uploading.
    fireEvent.click(screen.getByRole("button", { name: "Remove photo 1" }));
    expect(screen.queryByAltText("Item photo 2")).not.toBeInTheDocument();
    await act(async () => { finishUpload({ error: null }); });
    await waitFor(() =>
      expect(screen.getByAltText("Item photo 2")).toHaveAttribute("src", "https://example.test/new-photo.jpg"),
    );
    const srcs = screen.getAllByRole("img").map((img) => img.getAttribute("src"));
    expect(srcs).toEqual(["/two.jpg", "https://example.test/new-photo.jpg"]);
  });
});

describe("edit pop-up form reset", () => {
  const dish = (id: string, title: string, price: string): LinkRow => ({
    id,
    user_id: "u1",
    kind: "product",
    title,
    url: "",
    price,
    description: "",
    image_urls: [],
    category: "",
    option_label: null,
    options: [],
    option_prices: [],
    position: 0,
    enabled: true,
    created_at: "2026-12-13T00:00:00Z",
  });

  it("keeps unsaved edits when the parent re-renders with a fresh link object for the same dish", () => {
    const props = {
      open: true,
      onOpenChange: vi.fn(),
      userId: "u1",
      onSaveNew: vi.fn(),
      onSaveEdit: vi.fn(),
      onDelete: vi.fn(),
      menuMode: true,
    };
    const { rerender } = render(<ProductFormPopup {...props} link={dish("d1", "Paneer Tikka", "₹249")} />);
    fireEvent.change(screen.getByLabelText("Dish name"), { target: { value: "Paneer Tikka Angara" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹299" } });

    // A background refetch re-renders the page under the open pop-up;
    // franchise callers build a brand-new link object every render.
    rerender(<ProductFormPopup {...props} link={dish("d1", "Paneer Tikka", "₹249")} />);
    expect(screen.getByLabelText("Dish name")).toHaveValue("Paneer Tikka Angara");
    expect(screen.getByLabelText("Price")).toHaveValue("₹299");

    // Switching to a different dish still loads that dish.
    rerender(<ProductFormPopup {...props} link={dish("d2", "Dal Tadka", "₹199")} />);
    expect(screen.getByLabelText("Dish name")).toHaveValue("Dal Tadka");
    expect(screen.getByLabelText("Price")).toHaveValue("₹199");

    // Closing and reopening the same dish starts from the saved values.
    rerender(<ProductFormPopup {...props} open={false} link={dish("d2", "Dal Tadka", "₹199")} />);
    rerender(<ProductFormPopup {...props} link={dish("d2", "Dal Tadka", "₹199")} />);
    expect(screen.getByLabelText("Dish name")).toHaveValue("Dal Tadka");
  });
});
