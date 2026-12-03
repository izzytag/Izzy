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
});
