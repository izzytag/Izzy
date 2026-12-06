import { defineConfig } from "nitro";

/**
 * The whole app is one catch-all Vercel function. Without an
 * explicit maxDuration it runs at Vercel's default limit (10–15s),
 * which silently killed the AI catalogue draft: fetching photos
 * plus one Gemini vision request takes longer than that, so the
 * platform terminated the function mid-request and sellers only
 * ever saw "AI could not build a draft". 60s is the Hobby-plan
 * maximum; the AI server function budgets itself to 55s
 * (see src/lib/ai-catalogue.functions.ts). Other presets
 * (Cloudflare local builds) ignore the `vercel` key.
 */
export default defineConfig({
  vercel: {
    functions: {
      maxDuration: 60,
    },
  },
  // Long-cache the bundled static images (optimization audit
  // 2026-12-07, Batch A): filenames under public/ are stable, so
  // browsers and the CDN can keep them for a year instead of
  // revalidating on every visit. If an image's content ever
  // changes, give it a new filename. Seller uploads live in
  // Supabase storage and are not affected.
  routeRules: {
    "/examples/**": {
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
    "/guides/**": {
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
    "/og-image.jpg": {
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
  },
});
