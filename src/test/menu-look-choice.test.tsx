import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { menuLookOf, withMenuLook } from "@/lib/profile-identity";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { MenuLookPicker } from "@/components/MenuLookPicker";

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
  links: [1, 2, 3, 4].map((n) => ({
    id: String(n),
    title: `Dish ${n}`,
    url: "",
    kind: "product",
    price: "₹199",
    description: "",
    image_urls: [`https://example.com/dish-${n}.jpg`],
    category: "Starters",
  })),
};

describe("Menu look choice in Preview (2026-12-17)", () => {
  it("menu_look accepts pinterest/grid/list, default photo", () => {
    expect(menuLookOf({})).toBe("photo");
    expect(menuLookOf({ menu_look: "pinterest" })).toBe("pinterest");
    expect(menuLookOf({ menu_look: "grid" })).toBe("grid");
    expect(menuLookOf({ menu_look: "list" })).toBe("list");
    expect(menuLookOf({ menu_look: "junk" })).toBe("photo");
    expect(withMenuLook({ instagram: "x" }, "grid")).toEqual({
      instagram: "x",
      menu_look: "grid",
    });
  });

  it("Pinterest look renders masonry with varied photo heights", () => {
    const { container } = render(
      <PublicProfile
        data={{ ...MENU, socials: { menu_look: "pinterest" } }}
        theme="light"
        showBranding={false}
        compact
      />,
    );
    expect(container.querySelector('[data-menu-look="pinterest"]')).toBeTruthy();
    const pins = container.querySelectorAll('[data-pin-layout="pinterest"]');
    expect(pins.length).toBe(4);
    const aspects = new Set([...pins].map((p) => p.className.match(/aspect-\[[^\]]+\]|aspect-square/)?.[0]));
    expect(aspects.size).toBeGreaterThan(1);
  });

  it("Grid look renders equal cards", () => {
    const { container } = render(
      <PublicProfile
        data={{ ...MENU, socials: { menu_look: "grid" } }}
        theme="light"
        showBranding={false}
        compact
      />,
    );
    const wrap = container.querySelector('[data-menu-look="grid"]');
    expect(wrap?.className).toContain("grid-cols-2");
    const pins = container.querySelectorAll('[data-pin-layout="grid"]');
    expect(pins.length).toBe(4);
    for (const pin of pins) expect(pin.className).toContain("aspect-[4/5]");
  });

  it("Photo look stays the default current cards", () => {
    const { container } = render(
      <PublicProfile data={MENU} theme="light" showBranding={false} compact />,
    );
    expect(container.querySelector('[data-menu-look="photo"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-pin-layout="photo"]').length).toBe(4);
  });

  it("picker offers four looks, tap changes draft, Save appears when changed", () => {
    const onChange = vi.fn();
    render(
      <MenuLookPicker draft="pinterest" saved="photo" onChange={onChange} userId="u1" socials={{}} />,
    );
    for (const label of ["Photo", "Pinterest", "Grid", "List"]) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }
    expect(screen.getByRole("button", { name: "Pinterest" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    expect(onChange).toHaveBeenCalledWith("grid");
    expect(screen.getByRole("button", { name: "Save look" })).toBeTruthy();
  });
});
