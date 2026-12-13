import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";

const MENU: PublicData = {
  display_name: "Being",
  username: "being2",
  bio: null,
  category: "Cafe",
  avatar_url: "https://example.com/logo.jpg",
  socials: {},
  whatsapp: null,
  shop_type: "menu",
  upi_id: null,
  links: [
    { id: "1", title: "Burger", url: "", kind: "product", price: "₹999", image_urls: [] },
  ],
};

describe("customer menu business tag (Profile Show tag switch)", () => {
  it("shows logo, brand name and tag when Show tag is ON (default)", () => {
    render(<PublicProfile data={MENU} theme="light" showBranding={false} compact />);
    expect(screen.getByText("Being")).toBeInTheDocument();
    expect(screen.getByText("Cafe")).toBeInTheDocument();
    expect(screen.getByAltText("Being logo")).toBeInTheDocument();
  });

  it("hides the tag when Show tag is OFF, logo and name stay", () => {
    render(
      <PublicProfile
        data={{ ...MENU, socials: { show_tag: "0" } }}
        theme="light"
        showBranding={false}
        compact
      />,
    );
    expect(screen.getByText("Being")).toBeInTheDocument();
    expect(screen.queryByText("Cafe")).not.toBeInTheDocument();
    expect(screen.getByAltText("Being logo")).toBeInTheDocument();
  });
});
