import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/useRegion", () => ({ useRegion: () => "ROW" as const }));
vi.mock("@/lib/ai-catalogue.functions", () => ({
  createAiCatalogueDraft: vi.fn(async () => ({
    ok: false as const,
    reason: "not_configured" as const,
  })),
}));
vi.mock("@/lib/catalogue", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/catalogue")>();
  return {
    ...original,
    processCataloguePhoto: vi.fn(async () => new Blob(["jpeg"], { type: "image/jpeg" })),
    processAiCataloguePhoto: vi.fn(async () => new Blob(["ai-jpeg"], { type: "image/jpeg" })),
  };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        upload: vi.fn(async () => ({ error: null })),
        createSignedUrl: vi.fn(async (path: string) => ({
          data: { signedUrl: `https://example.test/${path}` },
          error: null,
        })),
      }),
    },
    from: () => ({
      insert: vi.fn(async () => ({ error: null })),
    }),
  },
}));

import { BulkProductSlides, type BulkCatalogueState } from "@/components/BulkCatalogue";
import { BulkCataloguePopup } from "@/components/BulkCataloguePopup";
import { createAiCatalogueDraft } from "@/lib/ai-catalogue.functions";
import { clampSlideIndex, newGroup, type BulkGroup, type BulkPhoto } from "@/lib/bulk-catalogue";
import { PRODUCT_CATEGORIES } from "@/lib/product-categories";
import { MENU_CATEGORIES } from "@/lib/shop-type";

function photo(id: string): BulkPhoto {
  return { id, hash: null, url: `https://example.test/${id}.jpg`, fileName: `${id}.jpg` };
}

function SlidesHarness({
  groups,
  categories = [...PRODUCT_CATEGORIES],
  updateGroup = vi.fn(),
}: {
  groups: BulkGroup[];
  categories?: readonly string[];
  updateGroup?: (groupId: string, patch: Partial<BulkGroup>) => void;
}) {
  const [slideIndex, setSlideIndex] = useState(0);
  const slideRowRef = useRef<HTMLDivElement>(null);
  const state = {
    groups,
    photos: groups.flatMap((g) => g.photoIds.map(photo)),
    selectedIds: [],
    categories,
    slideIndex,
    slideRowRef,
    goToSlide: (i: number) => setSlideIndex(clampSlideIndex(i, groups.length)),
    onSlideScroll: () => {},
    updateGroup,
    removePhotoFromGroup: vi.fn(),
    splitGroup: vi.fn(),
    ungroup: vi.fn(),
    addSelectedToGroup: vi.fn(),
    deleteProduct: vi.fn(),
  } as unknown as BulkCatalogueState;
  return <BulkProductSlides state={state} />;
}

describe("BulkProductSlides navigation", () => {
  it("shows one product at a time with Previous/Next bounds and dots", () => {
    const groups = [
      { ...newGroup(["p1"]), title: "One" },
      { ...newGroup(["p2"]), title: "Two" },
      { ...newGroup(["p3"]), title: "Three" },
    ];
    render(<SlidesHarness groups={groups} />);
    expect(screen.getByText("Product 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous product" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next product" }));
    expect(screen.getByText("Product 2 of 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Go to product 3" }));
    expect(screen.getByText("Product 3 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next product" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Previous product" }));
    expect(screen.getByText("Product 2 of 3")).toBeInTheDocument();
  });

  it("clamps the indicator when products are removed under a stale index", () => {
    const three = [
      { ...newGroup(["p1"]), title: "One" },
      { ...newGroup(["p2"]), title: "Two" },
      { ...newGroup(["p3"]), title: "Three" },
    ];
    const { rerender } = render(<SlidesHarness groups={three} />);
    fireEvent.click(screen.getByRole("button", { name: "Go to product 3" }));
    expect(screen.getByText("Product 3 of 3")).toBeInTheDocument();

    rerender(<SlidesHarness groups={three.slice(0, 2)} />);
    expect(screen.getByText("Product 2 of 2")).toBeInTheDocument();
  });

  it("AI draft card: category selector shows the AI category and saves a change", () => {
    const updateGroup = vi.fn();
    const group = {
      ...newGroup(["p1"]),
      title: "Butter Chicken",
      category: "Main Course",
      ai: { title: "Butter Chicken", description: "", category: "Main Course" },
    };
    render(<SlidesHarness groups={[group]} categories={MENU_CATEGORIES} updateGroup={updateGroup} />);
    const select = screen.getByLabelText("Category") as HTMLSelectElement;
    expect(select.value).toBe("Main Course");
    expect(screen.getByRole("option", { name: "Starters" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Desserts" })).toBeInTheDocument();
    // Shop categories are not offered to a menu shop.
    expect(screen.queryByRole("option", { name: "Clothes" })).toBeNull();

    fireEvent.change(select, { target: { value: "Starters" } });
    expect(updateGroup).toHaveBeenCalledWith(group.id, { category: "Starters" });
  });

  it("shop draft card: category selector offers product categories + own-category text", () => {
    const group = { ...newGroup(["p1"]), title: "Cake", category: "Food & bakery" };
    render(<SlidesHarness groups={[group]} />);
    const select = screen.getByLabelText("Category") as HTMLSelectElement;
    expect(select.value).toBe("Food & bakery");
    expect(screen.getByRole("option", { name: "Clothes" })).toBeInTheDocument();
    expect(screen.getByLabelText("Or type your own category")).toBeInTheDocument();
  });
});

describe("BulkCataloguePopup", () => {
  const props = {
    userId: "user-1",
    existingItemCount: 0,
    nextPosition: 0,
    isPro: true,
    existingTitles: [],
    onPublished: vi.fn(),
  };

  it("renders nothing while closed and the bulk flow while open", () => {
    const { rerender } = render(
      <BulkCataloguePopup {...props} open={false} onOpenChange={vi.fn()} />,
    );
    expect(screen.queryByText("Choose photos")).not.toBeInTheDocument();

    rerender(<BulkCataloguePopup {...props} open onOpenChange={vi.fn()} />);
    expect(screen.getByText("Upload photos in bulk")).toBeInTheDocument();
    expect(screen.getByText("Choose photos")).toBeInTheDocument();
  });

  it("keeps photos, groups and edits when closed and reopened", async () => {
    const { rerender } = render(<BulkCataloguePopup {...props} open onOpenChange={vi.fn()} />);

    const file = new File(["photo-bytes"], "cake.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose product photos"), {
      target: { files: [file] },
    });
    const photoButton = await screen.findByRole("button", { name: /Select photo cake\.jpg/ });

    // AI unavailable (mocked not_configured): manual grouping carries on.
    fireEvent.click(screen.getByRole("button", { name: /Create my catalogue with AI/ }));
    expect(await screen.findByText(/AI is not switched on yet/)).toBeInTheDocument();
    // The AI draft is sent the small (≤768px) AI copy, not the stored photo.
    const draftMock = vi.mocked(createAiCatalogueDraft);
    expect(draftMock).toHaveBeenCalledTimes(1);
    const draftArgs = draftMock.mock.calls[0]?.[0] as {
      data: { photoUrls: string[] };
    };
    expect(draftArgs.data.photoUrls).toHaveLength(1);
    expect(draftArgs.data.photoUrls[0]).toMatch(/-ai\.jpg$/);

    fireEvent.click(photoButton);
    fireEvent.click(screen.getByRole("button", { name: /Group selected into one product/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Review products \(1\)/ }));
    expect(await screen.findByText("Product 1 of 1")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Chocolate Cake" } });
    fireEvent.change(screen.getByLabelText("Price"), { target: { value: "₹499" } });
    expect(screen.getByRole("button", { name: /Publish 1 product/ })).toBeEnabled();

    rerender(<BulkCataloguePopup {...props} open={false} onOpenChange={vi.fn()} />);
    expect(screen.queryByText("Product 1 of 1")).not.toBeInTheDocument();

    rerender(<BulkCataloguePopup {...props} open onOpenChange={vi.fn()} />);
    expect(await screen.findByText("Product 1 of 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Chocolate Cake");
    expect(screen.getByLabelText("Price")).toHaveValue("₹499");
  });
});
