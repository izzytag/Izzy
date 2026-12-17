import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

describe("dashboard less work (2026-12-17)", () => {
  it("Home: no Business details form, no page-type card, QR/Views/Copy short", () => {
    const home = read("src/routes/_authenticated/dashboard.index.tsx");
    expect(home).not.toContain("<BusinessDetails");
    expect(home).not.toContain("page type you chose");
    expect(home).toContain("> QR</Link>");
    expect(home).toContain("Views");
    // Business details still accessible in My Shop/My Menu Edit
    expect(read("src/routes/_authenticated/dashboard.store.tsx")).toContain("<BusinessDetails");
  });

  it("Menu: one primary, short gating line, auto-live, search after 10", () => {
    const menu = read("src/routes/_authenticated/dashboard.products.tsx");
    expect(menu).toContain("shown free");
    expect(menu).toContain("enabled: true");
    expect(menu).not.toContain("saved as draft");
    expect(menu).toContain("storeRows.length > 10");
    expect(menu).not.toContain("> Upload photos in bulk");
    expect(menu).not.toContain("> Create menu from photo");
  });

  it("Multiple master menu: same pattern", () => {
    const m = read("src/components/FranchiseMasterMenu.tsx");
    expect(m).toContain("dishes.length > 10");
    expect(m).not.toContain("Upload photos in bulk");
  });

  it("Profile short labels", () => {
    const p = read("src/components/DashboardProfile.tsx");
    expect(p).toContain(">Name</Label>");
    expect(p).toContain(">Show tag</Label>");
    expect(p).toContain(">Category tabs</Label>");
    expect(p).not.toContain("Save business profile");
  });

  it("More: 5 rows no hints, referral one row", () => {
    const more = read("src/routes/_authenticated/dashboard.more.tsx");
    expect(more).not.toContain("hint");
    expect(more).not.toContain("Views & taps");
    expect(read("src/components/ReferralCard.tsx")).toContain("Refer &amp; earn");
  });
});
