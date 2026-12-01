import { Suspense } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateMock, eqMock, accountState } = vi.hoisted(() => {
  const eqMock = vi.fn(async (): Promise<{ error: { message: string; code?: string } | null }> => ({ error: null }));
  const updateMock = vi.fn((_patch: Record<string, unknown>) => ({ eq: eqMock }));
  const accountState: { current: unknown } = { current: null };
  return { updateMock, eqMock, accountState };
});

vi.mock("sonner", () => {
  const toastFn = vi.fn();
  return { toast: Object.assign(toastFn, { success: vi.fn(), error: vi.fn() }) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ update: updateMock }),
    storage: { from: () => ({ upload: vi.fn(), createSignedUrl: vi.fn() }) },
  },
}));
vi.mock("@/lib/account", () => ({
  accountQuery: { queryKey: ["account"], queryFn: async () => accountState.current },
  linksQuery: (uid: string) => ({ queryKey: ["links", uid], queryFn: async () => [] }),
}));
vi.mock("@/lib/useRegion", () => ({ useRegion: () => "IN" }));
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...actual,
    Link: ({ children, to, className }: { children?: React.ReactNode; to?: string; className?: string }) => (
      <a href={to ?? "#"} className={className}>{children}</a>
    ),
  };
});

import { toast } from "sonner";
import {
  contrastRatio,
  deriveBrandPalette,
  effectiveBrandColor,
  effectiveBrandColors,
  isMissingBrandColorColumnError,
  parseBrandColors,
  parseHexColor,
  relativeLuminance,
  serializeBrandColors,
  themeSeedColors,
  withoutBrandColorField,
} from "@/lib/brand-color";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { AppearancePage } from "@/routes/_authenticated/dashboard.appearance";

const TRIPLE = { bg: "#FFF7ED", btn: "#7C3AED", text: "#1E2330" };
const TRIPLE_JSON = serializeBrandColors(TRIPLE);

describe("parseHexColor", () => {
  it("accepts #RRGGBB and RRGGBB, normalising to uppercase with #", () => {
    expect(parseHexColor("#1E2330")).toBe("#1E2330");
    expect(parseHexColor("1e2330")).toBe("#1E2330");
    expect(parseHexColor("#7c3aed")).toBe("#7C3AED");
    expect(parseHexColor("  #D2E823  ")).toBe("#D2E823");
  });

  it("rejects anything else", () => {
    expect(parseHexColor("#ABC")).toBeNull();
    expect(parseHexColor("#12345G")).toBeNull();
    expect(parseHexColor("red")).toBeNull();
    expect(parseHexColor("")).toBeNull();
    expect(parseHexColor("#1234567")).toBeNull();
    expect(parseHexColor(null)).toBeNull();
    expect(parseHexColor(undefined)).toBeNull();
  });
});

describe("parseBrandColors", () => {
  it("parses the 3-colour JSON, normalising each hex", () => {
    expect(parseBrandColors('{"bg":"fff7ed","btn":"#7c3aed","text":"#1E2330"}')).toEqual(TRIPLE);
    expect(parseBrandColors(TRIPLE_JSON)).toEqual(TRIPLE);
  });

  it("is all-or-nothing: a missing or invalid colour rejects the whole value", () => {
    expect(parseBrandColors('{"bg":"#FFF7ED","btn":"#7C3AED"}')).toBeNull();
    expect(parseBrandColors('{"bg":"#FFF7ED","btn":"purple","text":"#1E2330"}')).toBeNull();
    expect(parseBrandColors('{"bg":123,"btn":"#7C3AED","text":"#1E2330"}')).toBeNull();
    expect(parseBrandColors("not json")).toBeNull();
    expect(parseBrandColors("")).toBeNull();
    expect(parseBrandColors(null)).toBeNull();
    expect(parseBrandColors(undefined)).toBeNull();
  });

  it("legacy plain hex is treated as the button colour with derived bg/text", () => {
    const colors = parseBrandColors("#7C3AED")!;
    expect(colors.btn).toBe("#7C3AED");
    expect(relativeLuminance(colors.bg)).toBeGreaterThan(0.8);
    expect(contrastRatio(colors.text, colors.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("effectiveBrandColor / effectiveBrandColors", () => {
  it("Pro + valid colours apply; free shops ignore them (mirrors effectiveTheme)", () => {
    expect(effectiveBrandColor(TRIPLE_JSON, true)).toBe(TRIPLE_JSON);
    expect(effectiveBrandColor(TRIPLE_JSON, false)).toBeNull();
    expect(effectiveBrandColor("#7C3AED", true)).toBe("#7C3AED");
    expect(effectiveBrandColor("not-a-colour", true)).toBeNull();
    expect(effectiveBrandColor(null, true)).toBeNull();
    expect(effectiveBrandColors(TRIPLE_JSON, true)).toEqual(TRIPLE);
    expect(effectiveBrandColors(TRIPLE_JSON, false)).toBeNull();
  });
});

describe("deriveBrandPalette (3 colours)", () => {
  it("returns null for invalid input", () => {
    expect(deriveBrandPalette("nope")).toBeNull();
    expect(deriveBrandPalette('{"bg":"#FFF7ED"}')).toBeNull();
    expect(deriveBrandPalette(null)).toBeNull();
    expect(deriveBrandPalette(undefined)).toBeNull();
  });

  it("uses the seller's background, button and text colours exactly", () => {
    const palette = deriveBrandPalette(TRIPLE_JSON)!;
    expect(palette["--page-bg"]).toBe("#FFF7ED");
    expect(palette["--page-btn"]).toBe("#7C3AED");
    expect(palette["--page-fg"]).toBe("#1E2330");
    expect(palette["--page-border"]).not.toBe("#FFF7ED");
  });

  it("dark button colour gets light button text; light button colour gets dark button text", () => {
    const dark = deriveBrandPalette(serializeBrandColors({ bg: "#FFFFFF", btn: "#1E2330", text: "#111111" }))!;
    expect(relativeLuminance(dark["--page-btn-fg"])).toBeGreaterThan(0.5);
    const light = deriveBrandPalette(serializeBrandColors({ bg: "#FFFFFF", btn: "#F5D90A", text: "#111111" }))!;
    expect(relativeLuminance(light["--page-btn-fg"])).toBeLessThan(0.1);
  });

  it("muted text passes 4.5:1 even when the seller's text colour fails on their background", () => {
    // Text #AAAAAA on bg #BBBBBB is the seller's choice for fg,
    // but muted must be adjusted away from bg until it passes.
    const palette = deriveBrandPalette(serializeBrandColors({ bg: "#BBBBBB", btn: "#1E2330", text: "#AAAAAA" }))!;
    expect(palette["--page-fg"]).toBe("#AAAAAA");
    expect(palette["--page-muted"]).not.toBe("#AAAAAA");
    expect(contrastRatio(palette["--page-muted"], palette["--page-bg"])).toBeGreaterThanOrEqual(4.5);
  });

  it("derived pairs clear WCAG AA 4.5:1 across random colour combinations", () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const randHex = () =>
      `#${[0, 1, 2].map(() => Math.floor(rand() * 256).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
    const failures: string[] = [];
    for (let i = 0; i < 300; i++) {
      const colors = { bg: randHex(), btn: randHex(), text: randHex() };
      const p = deriveBrandPalette(serializeBrandColors(colors))!;
      const pairs: [string, string][] = [
        [p["--page-muted"], p["--page-bg"]],
        [p["--page-btn-fg"], p["--page-btn"]],
        [p["--page-card-muted"], p["--page-btn"]],
      ];
      for (const [fg, bg] of pairs) {
        const ratio = contrastRatio(fg, bg);
        if (ratio < 4.5) failures.push(`${JSON.stringify(colors)}: ${fg} on ${bg} = ${ratio.toFixed(2)}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("themeSeedColors gives picker starting colours per preset theme", () => {
    expect(themeSeedColors("light")).toEqual({ bg: "#FCFCF9", btn: "#FFFFFF", text: "#121524" });
    expect(themeSeedColors("chai").bg).toBe("#EBDBC9");
    expect(themeSeedColors("unknown-theme")).toEqual(themeSeedColors("light"));
    expect(themeSeedColors(null)).toEqual(themeSeedColors("light"));
  });
});

describe("isMissingBrandColorColumnError", () => {
  it("recognises PostgREST missing-column errors for the brand colour column", () => {
    expect(
      isMissingBrandColorColumnError({
        message: "Could not find the 'brand_color' column of 'profiles' in the schema cache",
        code: "PGRST204",
      }),
    ).toBe(true);
    expect(isMissingBrandColorColumnError({ message: "column profiles.brand_color does not exist", code: "42703" })).toBe(true);
  });

  it("ignores unrelated errors", () => {
    expect(isMissingBrandColorColumnError({ message: "permission denied for table profiles", code: "42501" })).toBe(false);
    expect(isMissingBrandColorColumnError({ message: "Could not find the 'whatsapp_orders_enabled' column", code: "PGRST204" })).toBe(false);
    expect(isMissingBrandColorColumnError(null)).toBe(false);
    expect(isMissingBrandColorColumnError(undefined)).toBe(false);
  });

  it("withoutBrandColorField strips only the brand colour field", () => {
    expect(withoutBrandColorField({ brand_color: TRIPLE_JSON, theme: "light" })).toEqual({ theme: "light" });
  });
});

const SHOP: PublicData = {
  display_name: "Cake Factory",
  username: "cakefactory",
  bio: "Fresh cakes daily",
  category: "Bakery",
  avatar_url: null,
  socials: {},
  whatsapp: "919999999999",
  upi_id: null,
  links: [{ id: "1", title: "Chocolate cake", url: "", kind: "product", price: "₹499", image_urls: [] }],
};

function rootVar(container: HTMLElement, name: string): string {
  const root = container.firstElementChild as HTMLElement;
  return root.style.getPropertyValue(name) || root.getAttribute("style") || "";
}

describe("PublicProfile custom theme colours", () => {
  it("Pro + valid colours: palette vars applied to the storefront root", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: TRIPLE_JSON }} theme="light" showBranding={false} isPro />,
    );
    expect(rootVar(container, "--page-bg")).toContain("#FFF7ED");
    expect(rootVar(container, "--page-btn")).toContain("#7C3AED");
    expect(rootVar(container, "--page-fg")).toContain("#1E2330");
    expect(screen.getByText("Chocolate cake")).toBeTruthy();
  });

  it("legacy plain-hex value still applies (button colour)", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: "#7C3AED" }} theme="light" showBranding={false} isPro />,
    );
    expect(rootVar(container, "--page-btn")).toContain("#7C3AED");
  });

  it("free shop ignores brand_color and uses the preset theme", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: TRIPLE_JSON }} theme="light" showBranding isPro={false} />,
    );
    expect(rootVar(container, "--page-btn")).toBe("");
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("theme-light");
  });

  it("no isPro prop (demo/homepage callers): custom colours never apply", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: TRIPLE_JSON }} theme="light" showBranding={false} />,
    );
    expect(rootVar(container, "--page-btn")).toBe("");
  });

  it("invalid stored value: preset theme, no vars", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: '{"bg":"#FFF7ED"}' }} theme="light" showBranding={false} isPro />,
    );
    expect(rootVar(container, "--page-btn")).toBe("");
  });

  it("no brand colour: preset theme exactly as before", () => {
    const { container } = render(<PublicProfile data={SHOP} theme="chai" showBranding={false} isPro />);
    expect(rootVar(container, "--page-btn")).toBe("");
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("theme-chai");
  });
});

function makeAccount(isPro: boolean, brandColor: string | null = null) {
  return {
    user: { id: "user-1" },
    isPro,
    sub: null,
    profile: {
      id: "user-1",
      display_name: "Cake Factory",
      username: "cakefactory",
      bio: "Fresh cakes daily",
      category: "Bakery",
      avatar_url: null,
      theme: "light",
      brand_color: brandColor,
      socials: {},
      whatsapp: "919999999999",
      whatsapp_orders_enabled: true,
      upi_id: null,
      suspended: false,
    },
  };
}

function renderAppearance(isPro: boolean, brandColor: string | null = null) {
  accountState.current = makeAccount(isPro, brandColor);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Suspense fallback={null}>
        <AppearancePage />
      </Suspense>
    </QueryClientProvider>,
  );
}

describe("Shop look Customize your theme (Pro)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it("shows one card with Background, Button and Text pickers seeded from the preset theme", async () => {
    renderAppearance(true);
    expect(await screen.findByText("Customize your theme")).toBeTruthy();
    expect(screen.getByLabelText("Pick background colour")).toBeTruthy();
    expect(screen.getByLabelText("Pick button colour")).toBeTruthy();
    expect(screen.getByLabelText("Pick text colour")).toBeTruthy();
    expect((screen.getByLabelText("Background hex code") as HTMLInputElement).value).toBe("#FCFCF9");
    expect((screen.getByLabelText("Button hex code") as HTMLInputElement).value).toBe("#FFFFFF");
    expect((screen.getByLabelText("Text hex code") as HTMLInputElement).value).toBe("#121524");
  });

  it("typing a valid hex recolours the live preview", async () => {
    const { container } = renderAppearance(true);
    const bgBox = await screen.findByLabelText("Background hex code");
    fireEvent.change(bgBox, { target: { value: "#7C3AED" } });
    const previewRoot = container.querySelector("aside .theme-light") as HTMLElement;
    expect(previewRoot.style.getPropertyValue("--page-bg") || previewRoot.getAttribute("style") || "").toContain("#7C3AED");
    expect(screen.getByText(/Your shop uses your custom colours/)).toBeTruthy();
  });

  it("invalid hex shows an error and blocks the save", async () => {
    renderAppearance(true);
    const btnBox = await screen.findByLabelText("Button hex code");
    fireEvent.change(btnBox, { target: { value: "not-a-colour" } });
    expect(screen.getByText("Enter a valid colour like #1E2330.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Enter valid colours like #1E2330"));
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("saves the 3 colours as JSON with the rest of the appearance patch", async () => {
    renderAppearance(true);
    const bgBox = await screen.findByLabelText("Background hex code");
    fireEvent.change(bgBox, { target: { value: "7c3aed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved"));
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        brand_color: JSON.stringify({ bg: "#7C3AED", btn: "#FFFFFF", text: "#121524" }),
      }),
    );
    expect(eqMock).toHaveBeenCalledWith("id", "user-1");
  });

  it("Reset to theme returns to the preset theme (brand_color saved as null)", async () => {
    renderAppearance(true, TRIPLE_JSON);
    await screen.findByLabelText("Background hex code");
    fireEvent.click(screen.getByRole("button", { name: "Reset to theme" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved"));
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ brand_color: null }));
  });

  it("pre-0014: retries without brand_color and names migration 0014 in the toast", async () => {
    eqMock
      .mockResolvedValueOnce({
        error: {
          message: "Could not find the 'brand_color' column of 'profiles' in the schema cache",
          code: "PGRST204",
        },
      })
      .mockResolvedValueOnce({ error: null });
    renderAppearance(true);
    const bgBox = await screen.findByLabelText("Background hex code");
    fireEvent.change(bgBox, { target: { value: "#7C3AED" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Custom colours need a database update before they can save — ask for migration 0014 to be applied. Your other changes were saved.",
      ),
    );
    expect(updateMock).toHaveBeenCalledTimes(2);
    const retryPatch = updateMock.mock.calls[1]?.[0] as Record<string, unknown> | undefined;
    expect(retryPatch).toBeTruthy();
    expect(retryPatch).not.toHaveProperty("brand_color");
    expect(retryPatch).toHaveProperty("theme", "light");
    expect(toast.success).not.toHaveBeenCalled();
  });
});

describe("Shop look Customize your theme (Free)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it("free seller sees the locked card with Pro upsell, no pickers", async () => {
    renderAppearance(false);
    expect(await screen.findByText("Custom colours are a Pro feature.")).toBeTruthy();
    expect(screen.getByText("Unlock custom colours with Pro")).toBeTruthy();
    expect(screen.queryByLabelText("Pick background colour")).toBeNull();
    expect(screen.queryByLabelText("Background hex code")).toBeNull();
  });

  it("tapping the locked card explains the Pro upgrade", async () => {
    renderAppearance(false);
    fireEvent.click(await screen.findByRole("button", { name: /Your own colours/ }));
    expect(toast).toHaveBeenCalledWith("Pro feature", { description: "Upgrade to Pro to customize your theme colours." });
  });

  it("free seller save does not send brand_color at all", async () => {
    renderAppearance(false);
    await screen.findByText("Custom colours are a Pro feature.");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved"));
    const patch = updateMock.mock.calls[0]?.[0] as Record<string, unknown> | undefined;
    expect(patch).toBeTruthy();
    expect(patch).not.toHaveProperty("brand_color");
  });
});
