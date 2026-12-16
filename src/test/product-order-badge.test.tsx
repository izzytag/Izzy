import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";

import { DashboardLinkItem, type LinkRow } from "@/components/DashboardLinkItem";

const LINK: LinkRow = {
  id: "p1",
  user_id: "u1",
  kind: "product",
  title: "Cotton kurti",
  url: "",
  price: "₹999",
  description: "Soft cotton.",
  image_urls: ["/examples/kurti-800.webp"],
  category: "Clothes",
  option_label: null,
  options: [],
  option_prices: [],
  position: 2,
  enabled: true,
  created_at: "2026-11-01T00:00:00Z",
};

function renderCard(orderNumber?: number) {
  return render(
    <DndContext>
      <SortableContext items={[LINK.id]}>
        <ul>
          <DashboardLinkItem
            link={LINK}
            orderNumber={orderNumber}
            onUpdate={vi.fn()}
            onEdit={vi.fn()}
            hasWhatsApp
          />
        </ul>
      </SortableContext>
    </DndContext>,
  );
}

describe("product card order badge", () => {
  it("shows the 1-based shop order number on the card", () => {
    renderCard(3);
    expect(screen.getByText("#3")).toBeInTheDocument();
    expect(screen.getByLabelText("Order 3 on your shop")).toBeInTheDocument();
  });

  it("shows no badge when no order number is given", () => {
    renderCard(undefined);
    expect(screen.queryByText(/^#\d+$/)).not.toBeInTheDocument();
  });
});
