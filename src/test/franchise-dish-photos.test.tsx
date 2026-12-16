import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// FranchiseMasterMenu pulls in server functions; stub them so
// the card can render in isolation.
vi.mock("@/lib/franchise.functions", () => ({
  deleteFranchiseDish: vi.fn(),
  deleteFranchiseMenu: vi.fn(),
  publishFranchiseMenu: vi.fn(),
  saveFranchiseDish: vi.fn(),
  setFranchisePriceOverride: vi.fn(),
}));

import {
  dishCoverPhoto,
  dishPhotoUrls,
  normalizeFranchiseDishRow,
  supabaseStorageObjectPath,
  validateFranchiseDish,
} from "@/lib/franchise";
import { MenuDishCard } from "@/components/FranchiseMasterMenu";

describe("dish photo selection (live image_urls first)", () => {
  it("uses the first of imageUrls even when legacy image is empty", () => {
    const dish = { image: "", imageUrls: ["https://img/1.jpg", "https://img/2.jpg"] };
    expect(dishPhotoUrls(dish)).toEqual(["https://img/1.jpg", "https://img/2.jpg"]);
    expect(dishCoverPhoto(dish)).toBe("https://img/1.jpg");
  });

  it("falls back to the legacy single image", () => {
    expect(dishCoverPhoto({ image: "https://img/old.jpg", imageUrls: [] })).toBe(
      "https://img/old.jpg",
    );
    expect(dishPhotoUrls({ image: "https://img/old.jpg" })).toEqual(["https://img/old.jpg"]);
  });

  it("reads snake_case image_urls rows", () => {
    expect(dishCoverPhoto({ image: null, image_urls: ["https://img/a.jpg"] })).toBe(
      "https://img/a.jpg",
    );
  });

  it("returns no photo only when the dish truly has none", () => {
    expect(dishPhotoUrls({ image: null, imageUrls: [] })).toEqual([]);
    expect(dishCoverPhoto({ image: "  ", imageUrls: ["", null] })).toBeNull();
  });

  it("normalize backfills image from image_urls", () => {
    const row = normalizeFranchiseDishRow({
      image: null,
      image_urls: ["https://img/1.jpg", "https://img/2.jpg"],
    });
    expect(row.image).toBe("https://img/1.jpg");
    expect(row.imageUrls).toEqual(["https://img/1.jpg", "https://img/2.jpg"]);
  });

  it("normalize keeps legacy image as the only photo", () => {
    const row = normalizeFranchiseDishRow({ image: "https://img/old.jpg" });
    expect(row.image).toBe("https://img/old.jpg");
    expect(row.imageUrls).toEqual(["https://img/old.jpg"]);
  });
});

describe("MenuDishCard photo", () => {
  it("renders the first imageUrls photo when legacy image is empty", () => {
    const { container } = render(
      <ul>
        <MenuDishCard
          name="Paneer Tikka"
          price="₹249"
          category="Starters"
          image={null}
          imageUrls={["https://img/paneer.jpg", "https://img/paneer-2.jpg"]}
          photoCount={2}
          statusLabel="Shared menu"
          onEdit={() => {}}
          onDelete={() => {}}
        />
      </ul>,
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://img/paneer.jpg");
    expect(container.textContent).toContain("2 photos");
  });

  it("shows the letter placeholder only with no photo at all", () => {
    const { container } = render(
      <ul>
        <MenuDishCard
          name="Dal Tadka"
          price=""
          category="Main Course"
          image={null}
          imageUrls={[]}
          photoCount={0}
          statusLabel="Shared menu"
          onEdit={() => {}}
          onDelete={() => {}}
        />
      </ul>,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("No photo yet");
  });
});

describe("signed photo URL storage (Mukesh broken Burger photo, 2026-12-13)", () => {
  // A real-shaped long-lived signed URL for the private
  // catalogue bucket: bucket + owner id + file id + token.
  const signedUrl =
    "https://sqywkflszyraeurixtgy.supabase.co/storage/v1/object/sign/catalogue/" +
    "11111111-2222-3333-4444-555555555555/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp" +
    `?token=${"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"}.${"a".repeat(320)}.${"b".repeat(43)}`;

  it("never truncates a long signed photo URL when saving a dish", () => {
    expect(signedUrl.length).toBeGreaterThan(500);
    const result = validateFranchiseDish({
      name: "Burger",
      price: "999",
      image: signedUrl,
      imageUrls: [signedUrl],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.image).toBe(signedUrl);
      expect(result.value.imageUrls).toEqual([signedUrl]);
    }
  });

  it("recovers bucket + path from a stored signed URL even if its token was damaged", () => {
    const damaged = signedUrl.slice(0, 500);
    expect(supabaseStorageObjectPath(damaged)).toEqual({
      bucket: "catalogue",
      path: "11111111-2222-3333-4444-555555555555/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp",
    });
    expect(supabaseStorageObjectPath("https://example.com/dish.jpg")).toBeNull();
    expect(supabaseStorageObjectPath("/examples/spice-veg-biryani-800.webp")).toBeNull();
  });

  it("shows the letter placeholder, never a broken image, when the photo fails to load", () => {
    const { container } = render(
      <ul>
        <MenuDishCard
          name="Burger"
          price="₹999"
          category=""
          image={null}
          imageUrls={[signedUrl]}
          photoCount={1}
          statusLabel="Shared menu"
          onEdit={() => {}}
          onDelete={() => {}}
        />
      </ul>,
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe(signedUrl);
    fireEvent.error(img!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("B");
    expect(container.textContent).toContain("1 photo");
  });
});
