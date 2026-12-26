import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { OwnDomainFlow, domainSlug } from "@/components/OwnDomainFlow";

describe("own domain preview flow", () => {
  it("slugs a brand name into a domain label", () => {
    expect(domainSlug("Sagar Cafe")).toBe("sagarcafe");
    expect(domainSlug("Being 2!")).toBe("being2");
    expect(domainSlug("")).toBe("");
  });

  it("walks check → buy in own name → connect, honestly labelled", () => {
    render(<OwnDomainFlow initialBrand="Sagar Cafe" />);
    expect(screen.getByText("sagarcafe.in")).toBeTruthy();
    expect(screen.getByText(/indicative/i)).toBeTruthy();
    expect(screen.getByText(/₹99\/month/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Buy in your own name")).toBeTruthy();
    expect(screen.getByText(/stays in your account/i)).toBeTruthy();
    expect(screen.getByText(/No password or OTP/i)).toBeTruthy();
    const buy = screen.getByRole("link", { name: /Buy on Hostinger/i });
    expect(buy.getAttribute("href")).toContain("hostinger.in");
    expect(buy.getAttribute("href")).toContain("sagarcafe.in");

    fireEvent.click(screen.getByRole("button", { name: "I bought it" }));
    expect(screen.getByText("menu.sagarcafe.in")).toBeTruthy();
    expect(screen.getByText(/nothing is\s+connected yet/i)).toBeTruthy();
  });
});
