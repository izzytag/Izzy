import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

// Batch A safe duplicates (Mukesh, 2026-12-15): each thing in
// one place only.
describe("Batch A duplicates removed", () => {
  it("1 logo/name/tag only in Profile, not Business details", () => {
    const details = read("src/components/BusinessDetails.tsx");
    expect(details).not.toContain("shop-name");
    expect(details).not.toContain("shop-category");
    expect(details).not.toContain("Upload business logo");
    expect(details).toContain("Short description");
    expect(details).toContain("WhatsApp number for orders");
    expect(details).toContain("Accept WhatsApp orders");
    expect(read("src/components/DashboardProfile.tsx")).toContain("Business logo, name and tag");
  });

  it("2 WhatsApp number only in Business details, not Appearance", () => {
    const appearance = read("src/routes/_authenticated/dashboard.appearance.tsx");
    expect(appearance).not.toContain("WhatsApp number");
    expect(appearance).toContain("UPI ID");
  });

  it("3 Add/Delete outlet only on Home, not Profile", () => {
    const profile = read("src/components/DashboardProfile.tsx");
    expect(profile).not.toContain("Add a new outlet");
    expect(profile).not.toContain("removeFranchiseOutlet");
    expect(read("src/routes/_authenticated/dashboard.franchise.tsx")).toContain("Add a new outlet");
  });

  it("6 referral card only in More, not Plan page", () => {
    expect(read("src/routes/_authenticated/dashboard.upgrade.tsx")).not.toContain("ReferralCard");
    expect(read("src/routes/_authenticated/dashboard.more.tsx")).toContain("<ReferralCard");
  });

  it("7 no Colours & style button in Menu tab", () => {
    expect(read("src/routes/_authenticated/dashboard.products.tsx")).not.toContain("Colours &amp; style");
  });

  it("10 no trash icon on Menu dish card; Delete inside Edit Dish", () => {
    const master = read("src/components/FranchiseMasterMenu.tsx");
    expect(master).not.toContain("Delete ${name}");
    expect(read("src/components/ProductFormPopup.tsx")).toContain("Delete {noun}");
  });
});
