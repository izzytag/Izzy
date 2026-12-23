import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  parseMenuPhotoResponse,
  SAMPLE_MENU_DISHES,
} from "@/lib/menu-photo";
import { menuLookOf, withMenuLook } from "@/lib/profile-identity";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";

describe("Photo se Menu extraction parsing", () => {
  it("reads dishes, keeps unclear price blank and yellow-check", () => {
    const dishes = parseMenuPhotoResponse(
      JSON.stringify({
        dishes: [
          { title: "Paneer Tikka", category: "Starters", price: 249, priceUnclear: false, veg: "veg", confidence: "high" },
          { title: "Dal Makhani", category: "Main Course", price: null, priceUnclear: true, veg: "veg", optionLabel: "Size", options: ["Half", "Full"], optionPrices: [199, null], confidence: "check" },
          { title: "Paneer Tikka", category: "Starters", price: 249, priceUnclear: false, confidence: "high" },
          { title: "", category: "Starters", price: 99, priceUnclear: false, confidence: "high" },
        ],
      }),
    );
    expect(dishes).toHaveLength(2);
    expect(dishes?.[0]).toMatchObject({ title: "Paneer Tikka", price: "₹249", confidence: "high" });
    expect(dishes?.[1]).toMatchObject({
      title: "Dal Makhani",
      price: null,
      priceUnclear: true,
      confidence: "check",
      options: ["Half", "Full"],
      optionPrices: ["₹199", ""],
    });
  });

  it("sample fixture has one unclear-price dish to confirm", () => {
    expect(SAMPLE_MENU_DISHES.some((d) => d.priceUnclear && d.price === null)).toBe(true);
  });
});

describe("Menu look list format", () => {
  it("menu_look rides in socials JSON, default photo", () => {
    expect(menuLookOf({})).toBe("photo");
    expect(menuLookOf(withMenuLook({ instagram: "x" }, "list"))).toBe("list");
    expect(withMenuLook({ instagram: "x" }, "list").instagram).toBe("x");
  });

  const MENU: PublicData = {
    display_name: "Being",
    username: "being2",
    bio: null,
    category: "Restaurant",
    avatar_url: null,
    socials: {},
    whatsapp: null,
    shop_type: "menu",
    upi_id: null,
    links: [
      { id: "1", title: "Paneer Tikka", url: "", kind: "product", price: "₹249", description: "Veg · Char-grilled", image_urls: [], category: "Starters" },
      { id: "2", title: "Burger", url: "", kind: "product", price: "₹199", description: "", image_urls: ["https://example.com/burger.jpg"], category: "Starters" },
    ],
  };

  it("dish without photo shows as list row with price and Add", () => {
    render(<PublicProfile data={MENU} theme="light" showBranding={false} compact categoryTabsInPreview />);
    expect(screen.getByLabelText("Menu list")).toBeTruthy();
    expect(screen.getByText("Paneer Tikka")).toBeTruthy();
    expect(screen.getByText("₹249")).toBeTruthy();
    expect(screen.getAllByText("+ Add").length).toBeGreaterThan(0);
  });

  it("List look shows every dish as a row", () => {
    render(
      <PublicProfile
        data={{ ...MENU, socials: { menu_look: "list" } }}
        theme="light"
        showBranding={false}
        compact
        categoryTabsInPreview
      />,
    );
    const list = screen.getByLabelText("Menu list");
    expect(list.textContent).toContain("Paneer Tikka");
    expect(list.textContent).toContain("Burger");
  });
});

import { fireEvent } from "@testing-library/react";
import { MenuPhotoPopup } from "@/components/MenuPhotoPopup";

describe("Photo se Menu draft dish photo upload", () => {
  it("each draft dish has an Upload image option", () => {
    render(<MenuPhotoPopup open onOpenChange={() => {}} userId="u1" onPublish={async () => ({ published: 0 })} />);
    fireEvent.click(screen.getByRole("button", { name: "See a sample draft" }));
    expect(screen.getAllByText("Upload image").length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText(/Upload image for/).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Take photo/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Upload from gallery/ })).toBeTruthy();
  });
});

describe("Photo se Menu publish success next step", () => {
  it("after publishing, shows menu-live state with Get my QR code as the primary next step", async () => {
    let openChanges: boolean[] = [];
    render(
      <MenuPhotoPopup
        open
        onOpenChange={(o) => openChanges.push(o)}
        userId="u1"
        onPublish={async () => ({ published: 4 })}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "See a sample draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish menu" }));
    expect(await screen.findByText("Your menu is live")).toBeTruthy();
    expect(screen.getByText(/4 dishes are now on your menu/)).toBeTruthy();
    const qr = screen.getByRole("link", { name: /Get my QR code/ });
    expect(qr.getAttribute("href")).toBe("/dashboard/qr");
    // Dialog stays open until the owner chooses — no silent close.
    expect(openChanges).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(openChanges).toEqual([false]);
  });
});

describe("Photo se Menu publish never silently drops a dish (bug audit 2026-12-19)", () => {
  it("publishes a Half/Full dish that has size prices but no base price", async () => {
    let sent: { title: string; price: string; options: string[]; optionPrices: string[] }[] = [];
    render(
      <MenuPhotoPopup
        open
        onOpenChange={() => {}}
        userId="u1"
        onPublish={async (dishes) => {
          sent = dishes;
          return { published: dishes.length };
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "See a sample draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish menu" }));
    expect(await screen.findByText("Your menu is live")).toBeTruthy();
    // All 5 sample dishes go, including Dal Makhani (Half ₹199,
    // Full unclear, no base price) — previously dropped silently.
    expect(sent).toHaveLength(5);
    const dal = sent.find((d) => d.title === "Dal Makhani");
    expect(dal).toMatchObject({ price: "", options: ["Half", "Full"], optionPrices: ["₹199", ""] });
  });

  it("blocks publish and keeps the draft when a dish has no price at all", async () => {
    let calls = 0;
    render(
      <MenuPhotoPopup
        open
        onOpenChange={() => {}}
        userId="u1"
        onPublish={async () => {
          calls += 1;
          return { published: 0 };
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "See a sample draft" }));
    const firstPrice = document.querySelector("#menu-photo-price-0") as HTMLInputElement;
    fireEvent.change(firstPrice, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish menu" }));
    // Nothing published, draft intact for the owner to fix.
    expect(calls).toBe(0);
    expect(screen.getByText(/Check your menu draft \(5\)/)).toBeTruthy();
    expect(screen.queryByText("Your menu is live")).toBeNull();
  });
});
