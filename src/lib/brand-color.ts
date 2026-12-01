import type { CSSProperties } from "react";

/**
 * Custom brand colour (Pro feature, Shop look).
 *
 * Stored on the profiles row as brand_color (#RRGGBB text,
 * nullable) — see supabase/0014_brand_color.sql. Null means no
 * custom colour: the shop uses its selected preset theme
 * exactly as today. When a Pro seller picks a colour, the
 * storefront derives its whole palette from that one colour
 * with WCAG AA contrast guaranteed (4.5:1 minimum on every
 * text/background pair — the same contract the preset themes
 * in styles.css follow). Free shops ignore the column even
 * when a value is stored, mirroring effectiveTheme.
 *
 * Code must keep working before migration 0014 is applied: a
 * missing column reads as "no custom colour" (preset theme
 * behaviour), and the Shop look save retries without the
 * field plus an honest toast instead of pretending. Mirrors
 * the 0013 pattern in whatsapp-orders.ts.
 */

/** Parse "#RRGGBB" or "RRGGBB" to normalised "#RRGGBB" (uppercase). Null for anything else. */
export function parseHexColor(input: string | null | undefined): string | null {
  if (!input) return null;
  const match = input.trim().match(/^#?([0-9a-fA-F]{6})$/);
  const digits = match?.[1];
  return digits ? `#${digits.toUpperCase()}` : null;
}

/**
 * Brand colour actually shown on the public page: Pro only,
 * valid hex only. Free shops (and missing/invalid values)
 * fall back to the preset theme — mirrors effectiveTheme.
 */
export function effectiveBrandColor(
  brandColor: string | null | undefined,
  isPro: boolean,
): string | null {
  return isPro ? parseHexColor(brandColor) : null;
}

type Rgb = { r: number; g: number; b: number };

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };

function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const channel = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

/** Channel-wise mix: t=0 is `a`, t=1 is `b`. */
function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}

function linearize(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminanceOf({ r, g, b }: Rgb): number {
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastOf(a: Rgb, b: Rgb): number {
  const la = luminanceOf(a);
  const lb = luminanceOf(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** WCAG relative luminance of a hex colour. Exported for tests. */
export function relativeLuminance(hex: string): number {
  return luminanceOf(hexToRgb(hex));
}

/** WCAG contrast ratio between two hex colours (1–21). Exported for tests. */
export function contrastRatio(a: string, b: string): number {
  return contrastOf(hexToRgb(a), hexToRgb(b));
}

export type BrandPalette = {
  "--page-bg": string;
  "--page-fg": string;
  "--page-muted": string;
  "--page-btn": string;
  "--page-btn-fg": string;
  "--page-card-muted": string;
  "--page-border": string;
};

/**
 * Derive the full storefront palette (the same 7 CSS vars the
 * preset themes set) from one brand colour:
 * - btn is the brand colour itself (buttons, header pill,
 *   highlights, social icons);
 * - btn-fg is white or near-black, whichever passes 4.5:1 on
 *   the brand colour (one of pure white/black always does;
 *   softened only while it still passes);
 * - bg is the brand colour mixed 94% toward white (clean
 *   near-white tint);
 * - fg is the brand colour darkened until it passes 4.5:1
 *   on bg;
 * - muted is fg lightened toward bg, stopping while it still
 *   passes 4.5:1 on bg;
 * - card-muted is btn-fg blended toward the brand colour,
 *   targeting ~5.5:1 on btn (never below 4.5:1);
 * - border is the brand colour mixed 35% into bg.
 * Derivation targets carry a small margin (4.55) so the
 * rounded hex values still clear 4.5:1. Null for invalid hex.
 */
export function deriveBrandPalette(input: string | null | undefined): BrandPalette | null {
  const parsed = parseHexColor(input);
  if (!parsed) return null;
  const brand = hexToRgb(parsed);

  const btn = brand;
  const whiteContrast = contrastOf(WHITE, btn);
  const blackContrast = contrastOf(BLACK, btn);
  let btnFg = whiteContrast >= blackContrast ? WHITE : BLACK;
  // Soften pure white/black toward near-white/near-black, only
  // while the softened value still clears 4.5:1.
  const softened = btnFg === WHITE ? { r: 250, g: 250, b: 250 } : { r: 26, g: 26, b: 26 };
  if (contrastOf(softened, btn) >= 4.5) btnFg = softened;

  const bg = mix(brand, WHITE, 0.94);

  let fg = brand;
  for (let i = 0; i < 60 && contrastOf(fg, bg) < 4.55; i++) fg = mix(fg, BLACK, 0.1);

  let muted = fg;
  for (let t = 0.05; t <= 0.9; t += 0.05) {
    const candidate = mix(fg, bg, t);
    if (contrastOf(candidate, bg) >= 4.55) muted = candidate;
    else break;
  }

  const btnFgContrast = contrastOf(btnFg, btn);
  const cardFloor = btnFgContrast >= 5.5 ? 5.5 : 4.55;
  let cardMuted = btnFg;
  for (let t = 0.02; t <= 0.6; t += 0.02) {
    const candidate = mix(btnFg, brand, t);
    if (contrastOf(candidate, btn) >= cardFloor) cardMuted = candidate;
    else break;
  }

  const border = mix(bg, brand, 0.35);

  return {
    "--page-bg": rgbToHex(bg),
    "--page-fg": rgbToHex(fg),
    "--page-muted": rgbToHex(muted),
    "--page-btn": rgbToHex(btn),
    "--page-btn-fg": rgbToHex(btnFg),
    "--page-card-muted": rgbToHex(cardMuted),
    "--page-border": rgbToHex(border),
  };
}

/**
 * Inline CSS vars for the storefront root. Inline style
 * overrides the theme class vars, so preset themes are
 * untouched when no custom colour is set. Undefined for
 * missing/invalid values.
 */
export function brandColorStyle(input: string | null | undefined): CSSProperties | undefined {
  const palette = deriveBrandPalette(input);
  return palette ? (palette as CSSProperties) : undefined;
}

/**
 * True when a Supabase/PostgREST error says the brand_color
 * column does not exist yet (migration 0014 not applied).
 * Used by the Shop look save to retry without the field
 * instead of failing the whole save.
 */
export function isMissingBrandColorColumnError(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const message = (error.message ?? "").toLowerCase();
  const mentionsColumn = message.includes("brand_color");
  const missing =
    message.includes("could not find") ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    error.code === "PGRST204" ||
    error.code === "42703";
  return mentionsColumn && missing;
}

/** Copy of a profiles patch with the brand colour field removed (fallback save). */
export function withoutBrandColorField<T extends Record<string, unknown>>(
  patch: T,
): Omit<T, "brand_color"> {
  const { brand_color: _brandColor, ...rest } = patch as Record<string, unknown>;
  return rest as Omit<T, "brand_color">;
}
