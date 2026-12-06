// Google sign-in via Google Identity Services (GIS), 2026-12-06.
//
// Why: the Supabase-hosted OAuth redirect makes Google's account
// chooser say "to continue to <project-ref>.supabase.co", which
// looks untrustworthy to sellers. GIS runs Google's sign-in on our
// own domain (izzytag.shop) with our own OAuth client, and hands
// the resulting ID token to Supabase via signInWithIdToken — free,
// no Supabase custom domain needed.
//
// Fallback: until VITE_GOOGLE_CLIENT_ID is set in Vercel, the auth
// page keeps using the existing signInWithOAuth redirect flow, so
// nothing breaks in the meantime. See GoogleSignInButton.tsx.

/**
 * The Google OAuth Web client ID for GIS, from the build-time env
 * var. Empty string when unset (GIS disabled, OAuth fallback used).
 */
export function getGoogleClientId(): string {
  return (import.meta.env["VITE_GOOGLE_CLIENT_ID"] as string | undefined)?.trim() ?? "";
}

/** Which Google sign-in flow the auth page should use. */
export function googleSignInMethod(clientId: string): "gis" | "oauth" {
  return clientId ? "gis" : "oauth";
}

/**
 * A fresh random nonce for one sign-in attempt (Supabase docs
 * pattern: the SHA-256 hash goes to Google, the raw value goes to
 * Supabase, which checks they match — this binds the ID token to
 * this attempt and blocks replay).
 */
export function generateNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** SHA-256 of the nonce as lowercase hex, for Google's `nonce` field. */
export async function hashNonce(nonce: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * What the Google sign-in area shows (2026-12-06 polish fix).
 * The GIS script loads async, so before Google's button renders
 * there used to be a blank gap. Now the area shows, in order:
 * - "fallback": the OAuth button (no client ID, or GIS failed) —
 *   unchanged behaviour.
 * - "placeholder": an instant same-size stand-in while the GIS
 *   script loads and Google renders its button, so there is no
 *   blank gap and no layout shift.
 * - "button": Google's rendered GIS button.
 */
export type GisButtonDisplay = "fallback" | "placeholder" | "button";

export function gisButtonDisplayState(input: {
  method: "gis" | "oauth";
  gisFailed: boolean;
  gisRendered: boolean;
}): GisButtonDisplay {
  if (input.method !== "gis" || input.gisFailed) return "fallback";
  return input.gisRendered ? "button" : "placeholder";
}
