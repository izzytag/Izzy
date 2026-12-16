import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");

// Mukesh 2026-12-16: all popups curved corner, clean look.
describe("popup curved corners", () => {
  it("dialogs are rounded on phone too, not only sm:", () => {
    for (const f of ["src/components/ui/dialog.tsx", "src/components/ui/alert-dialog.tsx"]) {
      const s = read(f);
      expect(s).toContain("rounded-[24px]");
      expect(s).toContain("w-[calc(100vw-24px)]");
      expect(s).not.toContain("sm:rounded-lg");
    }
  });
  it("sheets and drawer have curved edges", () => {
    const sheet = read("src/components/ui/sheet.tsx");
    for (const c of ["rounded-b-[24px]", "rounded-t-[24px]", "rounded-r-[24px]", "rounded-l-[24px]"]) expect(sheet).toContain(c);
    expect(read("src/components/ui/drawer.tsx")).toContain("rounded-t-[24px]");
  });
  it("popover, menus, select, toast are rounded-2xl", () => {
    for (const f of ["popover", "dropdown-menu", "context-menu", "menubar", "select", "hover-card"]) {
      expect(read(`src/components/ui/${f}.tsx`)).toContain("rounded-2xl");
    }
    expect(read("src/components/ui/sonner.tsx")).toContain("!rounded-2xl");
  });
  it("Create menu from photo popup is inset with visible curved corners on phone", () => {
    const s = read("src/components/MenuPhotoPopup.tsx");
    expect(s).toContain("w-[calc(100vw-24px)]");
    expect(s).toContain("max-w-[calc(100vw-24px)]");
    expect(s).toContain("rounded-[24px]");
    expect(s).toContain("max-h-[calc(100dvh-32px)]");
    expect(s).toContain("overflow-y-auto");
  });
  it("no dialog usage overrides corners or full width", () => {
    for (const f of ["src/components/MenuPhotoPopup.tsx","src/components/BulkCataloguePopup.tsx","src/components/DashboardProfile.tsx","src/components/ProductFormPopup.tsx","src/components/ReportShopButton.tsx","src/routes/_authenticated/dashboard.franchise.tsx"]) {
      const s = read(f);
      expect(s).not.toContain("rounded-none");
      expect(s).not.toMatch(/DialogContent className="[^"]*\bw-full\b/);
    }
  });
  it("dish dialog and cart are curved sheets", () => {
    expect(read("src/components/CatalogueCard.tsx")).toContain("rounded-t-[28px]");
    expect(read("src/components/WhatsAppCart.tsx")).toContain("rounded-t-[28px]");
  });
});
