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
