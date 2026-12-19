import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Switch } from "@/components/ui/switch";

// Phone-first (2026-12-18): toggles such as Show tag, Category
// tabs, Accept WhatsApp orders and outlet Live were 20x36px —
// too small to tap reliably. Track is now 32x52px with a 48px
// tall hit area.
describe("switch tap target", () => {
  it("renders a large phone-friendly switch that still toggles", () => {
    const onChange = vi.fn();
    render(<Switch aria-label="Show tag" onCheckedChange={onChange} />);
    const toggle = screen.getByRole("switch", { name: "Show tag" });
    expect(toggle.className).toContain("h-8");
    expect(toggle.className).toContain("w-[52px]");
    expect(toggle.className).toContain("after:-inset-y-2");
    expect(toggle.className).not.toContain("h-5");
    expect(toggle.className).not.toContain("w-9");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(toggle).toBeChecked();
  });
});
