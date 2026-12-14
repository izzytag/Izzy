import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CatalogueCard } from "@/components/CatalogueCard";

describe("design implemented (Mukesh 2026-12-14)", () => {
  it("QR dish card has clear Add pill, adds directly", () => {
    const onAdd = vi.fn();
    render(<CatalogueCard item={{id:"b",title:"Burger",price:"₹999",image_urls:[]}} whatsapp={null} pageUrl="/being2" menuMode onAddToCart={onAdd} />);
    const btn = screen.getByRole("button", { name: "Add Burger" });
    expect(btn.className).toContain("min-h-[44px]");
    fireEvent.click(btn);
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({title:"Burger"}), "", 1);
    expect(screen.getByText("Added")).toBeTruthy();
  });
  it("dish with sizes: Add opens size picker, does not add blindly", () => {
    const onAdd = vi.fn();
    render(<CatalogueCard item={{id:"p",title:"Pizza",price:"₹299",image_urls:[],option_label:"Size",options:["Small","Large"],option_prices:["₹159","₹299"]}} whatsapp={null} pageUrl="/being2" menuMode onAddToCart={onAdd} />);
    fireEvent.click(screen.getByRole("button", { name: "Add Pizza" }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Pizza" })).toBeTruthy();
  });
});
