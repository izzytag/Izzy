import type { CSSProperties } from "react";

/**
 * Custom theme colours (Pro feature, Shop look).
 *
 * Stored on the profiles row as brand_color (text, nullable)
 * — see supabase/0014_brand_color.sql. The value is JSON with
 * the three colours the seller picks in the "Customize your
 * theme" card: {"bg":"#RRGGBB","btn":"#RRGGBB","text":"#RRGGBB"}.
 * Null means no custom colours: the shop uses its selected
 * preset theme exactly as today. When a Pro seller sets the
 * three colours, the storefront uses them directly (bg, btn,
 * fg) and derives the rest with WCAG AA contrast guaranteed
 * (4.5:1 minimum on every derived text/background pair — the
 * same contract the preset themes in styles.css follow).
 * Free shops ignore the column even when a value is stored,
 * mirroring effectiveTheme.
 *
 * A plain "#RRGGBB" value (the earlier single-colour format;
 * none exist live — migration 0014 is not applied yet) is
 * still accepted: it is treated as the button colour and the
 * background/text are derived from it.
 *
 * Code must keep working before migration 0014 is applied: a
 * missing column reads as "no custom colours" (preset theme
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

/** The three colours a Pro seller sets in "Customize your theme". */
export type BrandColors = { bg: string; btn: string; text: string };

/**
 * Parse a stored brand_color value into the 3 colours.
 * All-or-nothing: a JSON value needs all three valid hexes.
 * A plain "#RRGGBB" (earlier single-colour format) is treated
 * as the button colour, with background and text derived the
 * way the single-colour version derived them. Null for
 * anything else.
 */
export function parseBrandColors(input: string | null | undefined): BrandColors | null {
  if (!input) return null;
  const trimmed = input.trim();
  const legacy = parseHexColor(trimmed);
  if (legacy) {
    const palette = deriveSingleColorPalette(legacy);
    return { bg: palette["--page-bg"], btn: legacy, text: palette["--page-fg"] };
  }
  try {
    const obj = JSON.parse(trimmed) as { bg?: unknown; btn?: unknown; text?: unknown };
    const bg = parseHexColor(typeof obj.bg === "string" ? obj.bg : null);
    const btn = parseHexColor(typeof obj.btn === "string" ? obj.btn : null);
    const text = parseHexColor(typeof obj.text === "string" ? obj.text : null);
    if (!bg || !btn || !text) return null;
    return { bg, btn, text };
  } catch {
    return null;
  }
}

/** Serialise the 3 colours for storage in brand_color. */
export function serializeBrandColors(colors: BrandColors): string {
  return JSON.stringify({ bg: colors.bg, btn: colors.btn, text: colors.text });
}

/**
 * Brand colour value actually shown on the public page: Pro
 * only, valid value only. Returns the stored string when it
 * applies (brandColorStyle parses it), null when the preset
 * theme should be used — mirrors effectiveTheme.
 */
export function effectiveBrandColor(
  brandColor: string | null | undefined,
  isPro: boolean,
): string | null {
  return isPro && parseBrandColors(brandColor) ? (brandColor as string) : null;
}

/** The 3 colours actually shown on the public page (Pro + valid only). */
export function effectiveBrandColors(
  brandColor: string | null | undefined,
  isPro: boolean,
): BrandColors | null {
  return isPro ? parseBrandColors(brandColor) : null;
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

/** White or near-black, whichever passes 4.5:1 on `btn` (one always does; softened only while it still passes). */
function deriveBtnFg(btn: Rgb): Rgb {
  const whiteContrast = contrastOf(WHITE, btn);
  const blackContrast = contrastOf(BLACK, btn);
  let btnFg = whiteContrast >= blackContrast ? WHITE : BLACK;
  const softened = btnFg === WHITE ? { r: 250, g: 250, b: 250 } : { r: 26, g: 26, b: 26 };
  if (contrastOf(softened, btn) >= 4.5) btnFg = softened;
  return btnFg;
}

/** btn-fg blended toward btn, targeting ~5.5:1 (never below the 4.55 derivation floor). */
function deriveCardMuted(btnFg: Rgb, btn: Rgb): Rgb {
  const btnFgContrast = contrastOf(btnFg, btn);
  const cardFloor = btnFgContrast >= 5.5 ? 5.5 : 4.55;
  let cardMuted = btnFg;
  for (let t = 0.02; t <= 0.6; t += 0.02) {
    const candidate = mix(btnFg, btn, t);
    if (contrastOf(candidate, btn) >= cardFloor) cardMuted = candidate;
    else break;
  }
  return cardMuted;
}

/**
 * Muted text from the seller's text colour on their
 * background. When the text colour passes 4.5:1 on bg, muted
 * is the text blended toward bg, stopping while it still
 * passes. When the text colour itself fails on bg (the
 * seller's fg stays exactly as picked — their choice), muted
 * moves the text toward whichever of black/white contrasts
 * better with bg until it passes — so muted text always
 * clears 4.5:1.
 */
function deriveMuted(text: Rgb, bg: Rgb): Rgb {
  if (contrastOf(text, bg) >= 4.55) {
    let muted = text;
    for (let t = 0.05; t <= 0.9; t += 0.05) {
      const candidate = mix(text, bg, t);
      if (contrastOf(candidate, bg) >= 4.55) muted = candidate;
      else break;
    }
    return muted;
  }
  // Move toward whichever of black/white contrasts better
  // with bg (one of them always clears 4.5:1 on any colour).
  const target = contrastOf(WHITE, bg) >= contrastOf(BLACK, bg) ? WHITE : BLACK;
  let muted = text;
  for (let i = 0; i < 60 && contrastOf(muted, bg) < 4.55; i++) muted = mix(muted, target, 0.1);
  return muted;
}

/**
 * Derive the full storefront palette (the same 7 CSS vars
 * the preset themes set) from the seller's 3 colours:
 * - bg, btn and fg are exactly what the seller picked;
 * - btn-fg is white or near-black, whichever passes 4.5:1 on
 *   btn;
 * - muted is derived from text on bg (see deriveMuted) and
 *   always passes 4.5:1;
 * - card-muted is btn-fg blended toward btn, targeting
 *   ~5.5:1 on btn (never below 4.5:1);
 * - border is btn mixed 35% into bg.
 * Derivation targets carry a small margin (4.55) so the
 * rounded hex values still clear 4.5:1.
 */
export function deriveBrandPaletteFromColors(colors: BrandColors): BrandPalette {
  const bg = hexToRgb(colors.bg);
  const btn = hexToRgb(colors.btn);
  const text = hexToRgb(colors.text);

  const btnFg = deriveBtnFg(btn);
  const muted = deriveMuted(text, bg);
  const cardMuted = deriveCardMuted(btnFg, btn);
  const border = mix(bg, btn, 0.35);

  return {
    "--page-bg": rgbToHex(bg),
    "--page-fg": rgbToHex(text),
    "--page-muted": rgbToHex(muted),
    "--page-btn": rgbToHex(btn),
    "--page-btn-fg": rgbToHex(btnFg),
    "--page-card-muted": rgbToHex(cardMuted),
    "--page-border": rgbToHex(border),
  };
}

/**
 * The earlier single-colour derivation, kept for plain
 * "#RRGGBB" values: btn is the colour itself, bg a near-white
 * tint of it, fg the colour darkened until it passes on bg.
 */
function deriveSingleColorPalette(hex: string): BrandPalette {
  const brand = hexToRgb(hex);
  const bg = mix(brand, WHITE, 0.94);
  let fg = brand;
  for (let i = 0; i < 60 && contrastOf(fg, bg) < 4.55; i++) fg = mix(fg, BLACK, 0.1);
  return deriveBrandPaletteFromColors({ bg: rgbToHex(bg), btn: hex, text: rgbToHex(fg) });
}

/**
 * Derive the full storefront palette from a stored
 * brand_color value (3-colour JSON, or legacy single hex).
 * Null for invalid values.
 */
export function deriveBrandPalette(input: string | null | undefined): BrandPalette | null {
  const colors = parseBrandColors(input);
  return colors ? deriveBrandPaletteFromColors(colors) : null;
}

/**
 * Inline CSS vars for the storefront root. Inline style
 * overrides the theme class vars, so preset themes are
 * untouched when no custom colours are set. Undefined for
 * missing/invalid values.
 */
export function brandColorStyle(input: string | null | undefined): CSSProperties | undefined {
  const palette = deriveBrandPalette(input);
  return palette ? (palette as CSSProperties) : undefined;
}

/**
 * Hex approximations of each preset theme's bg/btn/fg (the
 * themes are oklch in styles.css) — used to seed the three
 * pickers from the theme the seller currently sees.
 */
const THEME_SEEDS: Record<string, BrandColors> = {
  light: { bg: "#FCFCF9", btn: "#FFFFFF", text: "#121524" },
  dark: { bg: "#0D0F18", btn: "#1E212E", text: "#F4F5F9" },
  indigo: { bg: "#423BC0", btn: "#F6F8FF", text: "#F6F8FF" },
  marigold: { bg: "#FFC43D", btn: "#5A1B00", text: "#461A00" },
  mint: { bg: "#CDF6E3", btn: "#00724C", text: "#003928" },
  rose: { bg: "#FFDEE2", btn: "#FFF9FA", text: "#5A1627" },
  ocean: { bg: "#003350", btn: "#14BBC2", text: "#E4F5FB" },
  chai: { bg: "#EBDBC9", btn: "#684231", text: "#3E281B" },
};

/** Picker starting colours for a preset theme (falls back to Light). */
export function themeSeedColors(theme: string | null | undefined): BrandColors {
  const seed = THEME_SEEDS[theme ?? "light"] ?? THEME_SEEDS["light"];
  return seed ?? { bg: "#FCFCF9", btn: "#FFFFFF", text: "#121524" };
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
