import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CatalogueDetails } from "@/components/CatalogueEditor";
import { buildProductData } from "@/components/ProductFormPopup";

function Harness({ initialCategory = "" }: { initialCategory?: string }) {
  const [category, setCategory] = useState(initialCategory);
  const [optionLabel, setOptionLabel] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  return (
    <>
      <CatalogueDetails
        category={category}
        onCategory={setCategory}
        optionLabel={optionLabel}
        onOptionLabel={setOptionLabel}
        options={options}
        onOptions={setOptions}
        description={description}
        onDescription={setDescription}
      />
      <p data-testid="saved-category">
        {buildProductData({ title: "T", price: "", desc: "", images: [], category, optionLabel, options, optionPrices: [] }).category ?? "none"}
      </p>
    </>
  );
}

describe("CatalogueDetails custom category", () => {
  it("typing a category and tapping Add applies it and it saves", () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Add your own category"), { target: { value: "  Jeans  " } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(screen.getByTestId("saved-category").textContent).toBe("Jeans");
    expect(screen.getByText(/Your category: Jeans/)).toBeTruthy();
  });

  it("Enter applies the typed category too", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Add your own category");
    fireEvent.change(input, { target: { value: "Shake" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByTestId("saved-category").textContent).toBe("Shake");
  });

  it("shows a saved custom category in the input when editing", () => {
    render(<Harness initialCategory="Jeans" />);
    expect((screen.getByLabelText("Add your own category") as HTMLInputElement).value).toBe("Jeans");
    expect(screen.getByTestId("saved-category").textContent).toBe("Jeans");
  });

  it("preset chips still apply as before", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Clothes" }));
    expect(screen.getByTestId("saved-category").textContent).toBe("Clothes");
  });
});
