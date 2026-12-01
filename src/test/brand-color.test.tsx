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
  isMissingBrandColorColumnError,
  parseHexColor,
  relativeLuminance,
  withoutBrandColorField,
} from "@/lib/brand-color";
import { PublicProfile, type PublicData } from "@/components/PublicProfile";
import { AppearancePage } from "@/routes/_authenticated/dashboard.appearance";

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

describe("effectiveBrandColor", () => {
  it("Pro + valid colour applies; free shops ignore it (mirrors effectiveTheme)", () => {
    expect(effectiveBrandColor("#7C3AED", true)).toBe("#7C3AED");
    expect(effectiveBrandColor("#7C3AED", false)).toBeNull();
    expect(effectiveBrandColor("not-a-colour", true)).toBeNull();
    expect(effectiveBrandColor(null, true)).toBeNull();
    expect(effectiveBrandColor(undefined, true)).toBeNull();
  });
});

describe("deriveBrandPalette", () => {
  it("returns null for invalid input", () => {
    expect(deriveBrandPalette("nope")).toBeNull();
    expect(deriveBrandPalette(null)).toBeNull();
    expect(deriveBrandPalette(undefined)).toBeNull();
  });

  it("uses the brand colour as the button colour and a near-white tint as background", () => {
    const palette = deriveBrandPalette("#7C3AED")!;
    expect(palette["--page-btn"]).toBe("#7C3AED");
    expect(relativeLuminance(palette["--page-bg"])).toBeGreaterThan(0.8);
  });

  it("dark brand colour gets light button text; light brand colour gets dark button text", () => {
    const dark = deriveBrandPalette("#1E2330")!;
    expect(relativeLuminance(dark["--page-btn-fg"])).toBeGreaterThan(0.5);
    const light = deriveBrandPalette("#F5D90A")!;
    expect(relativeLuminance(light["--page-btn-fg"])).toBeLessThan(0.1);
  });

  it("every text/background pair clears WCAG AA 4.5:1 across a colour sweep", () => {
    const hslToHex = (h: number, s: number, l: number) => {
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l - c / 2;
      const [r, g, b] =
        h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
      const channel = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
      return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
    };
    const failures: string[] = [];
    for (let h = 0; h < 360; h += 15) {
      for (const s of [0.3, 0.7, 1]) {
        for (const l of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          const hex = hslToHex(h, s, l);
          const p = deriveBrandPalette(hex)!;
          const pairs: [string, string][] = [
            [p["--page-fg"], p["--page-bg"]],
            [p["--page-muted"], p["--page-bg"]],
            [p["--page-btn-fg"], p["--page-btn"]],
            [p["--page-card-muted"], p["--page-btn"]],
          ];
          for (const [fg, bg] of pairs) {
            const ratio = contrastRatio(fg, bg);
            if (ratio < 4.5) failures.push(`${hex}: ${fg} on ${bg} = ${ratio.toFixed(2)}`);
          }
        }
      }
    }
    // Greys and extremes too.
    for (const hex of ["#000000", "#FFFFFF", "#808080", "#767676", "#595959", "#D2E823", "#2665D6"]) {
      const p = deriveBrandPalette(hex)!;
      expect(contrastRatio(p["--page-fg"], p["--page-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p["--page-muted"], p["--page-bg"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p["--page-btn-fg"], p["--page-btn"])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p["--page-card-muted"], p["--page-btn"])).toBeGreaterThanOrEqual(4.5);
    }
    expect(failures).toEqual([]);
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
    expect(withoutBrandColorField({ brand_color: "#7C3AED", theme: "light" })).toEqual({ theme: "light" });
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

function rootStyle(container: HTMLElement): string {
  const root = container.firstElementChild as HTMLElement;
  return root.style.getPropertyValue("--page-btn") || root.getAttribute("style") || "";
}

describe("PublicProfile custom brand colour", () => {
  it("Pro + valid brand colour: palette vars applied to the storefront root", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: "#7C3AED" }} theme="light" showBranding={false} isPro />,
    );
    expect(rootStyle(container)).toContain("#7C3AED");
    expect(screen.getByText("Chocolate cake")).toBeTruthy();
  });

  it("free shop ignores brand_color and uses the preset theme", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: "#7C3AED" }} theme="light" showBranding isPro={false} />,
    );
    expect(rootStyle(container)).toBe("");
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain("theme-light");
  });

  it("no isPro prop (demo/homepage callers): brand colour never applies", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: "#7C3AED" }} theme="light" showBranding={false} />,
    );
    expect(rootStyle(container)).toBe("");
  });

  it("invalid stored colour: preset theme, no vars", () => {
    const { container } = render(
      <PublicProfile data={{ ...SHOP, brand_color: "purple-ish" }} theme="light" showBranding={false} isPro />,
    );
    expect(rootStyle(container)).toBe("");
  });

  it("no brand colour: preset theme exactly as before", () => {
    const { container } = render(<PublicProfile data={SHOP} theme="chai" showBranding={false} isPro />);
    expect(rootStyle(container)).toBe("");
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

describe("Shop look custom colour (Pro)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it("shows the colour picker and hex box; typing a valid hex recolours the live preview", async () => {
    const { container } = renderAppearance(true);
    const hexBox = await screen.findByLabelText("Brand colour hex code");
    expect(screen.getByLabelText("Pick your brand colour")).toBeTruthy();
    fireEvent.change(hexBox, { target: { value: "#7C3AED" } });
    const previewRoot = container.querySelector("aside .theme-light") as HTMLElement;
    expect(previewRoot.style.getPropertyValue("--page-btn") || previewRoot.getAttribute("style") || "").toContain("#7C3AED");
    expect(screen.getByText(/Your shop uses #7C3AED/)).toBeTruthy();
  });

  it("invalid hex shows an error and blocks the save", async () => {
    renderAppearance(true);
    const hexBox = await screen.findByLabelText("Brand colour hex code");
    fireEvent.change(hexBox, { target: { value: "not-a-colour" } });
    expect(screen.getByText("Enter a valid colour like #1E2330.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Enter a valid colour like #1E2330"));
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("saves the brand colour with the rest of the appearance patch", async () => {
    renderAppearance(true);
    const hexBox = await screen.findByLabelText("Brand colour hex code");
    fireEvent.change(hexBox, { target: { value: "7c3aed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved"));
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ brand_color: "#7C3AED" }));
    expect(eqMock).toHaveBeenCalledWith("id", "user-1");
  });

  it("Clear returns to the preset theme (brand_color saved as null)", async () => {
    renderAppearance(true, "#7C3AED");
    await screen.findByLabelText("Brand colour hex code");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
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
    const hexBox = await screen.findByLabelText("Brand colour hex code");
    fireEvent.change(hexBox, { target: { value: "#7C3AED" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Custom colour needs a database update before it can save — ask for migration 0014 to be applied. Your other changes were saved.",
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

describe("Shop look custom colour (Free)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    eqMock.mockResolvedValue({ error: null });
  });

  it("free seller sees the locked block with Pro upsell, no picker", async () => {
    renderAppearance(false);
    expect(await screen.findByText("Custom colour is a Pro feature.")).toBeTruthy();
    expect(screen.getByText("Unlock custom colour with Pro")).toBeTruthy();
    expect(screen.queryByLabelText("Pick your brand colour")).toBeNull();
    expect(screen.queryByLabelText("Brand colour hex code")).toBeNull();
  });

  it("tapping the locked block explains the Pro upgrade", async () => {
    renderAppearance(false);
    fireEvent.click(await screen.findByRole("button", { name: /Your brand colour/ }));
    expect(toast).toHaveBeenCalledWith("Pro feature", { description: "Upgrade to Pro to use your own brand colour." });
  });

  it("free seller save does not send brand_color at all", async () => {
    renderAppearance(false);
    await screen.findByText("Custom colour is a Pro feature.");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved"));
    const patch = updateMock.mock.calls[0]?.[0] as Record<string, unknown> | undefined;
    expect(patch).toBeTruthy();
    expect(patch).not.toHaveProperty("brand_color");
  });
});
