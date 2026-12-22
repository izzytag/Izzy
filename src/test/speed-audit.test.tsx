import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");
describe("speed audit 2026-12-15", () => {
  it("homepage showcase images carry dimensions", () => {
    expect(read("src/routes/index.tsx")).toMatch(/width=\{800\}\s+height=\{600\}/);
  });
  it("anonymous visitors skip Supabase and toast code", () => {
    expect(read("src/lib/useSession.ts")).toContain("hasStoredSession");
    expect(read("src/lib/useSession.ts")).not.toContain('from "@/integrations/supabase/client"');
    expect(read("src/routes/__root.tsx")).toContain("const Toaster = lazy");
  });
  it("first customer-menu dishes load eagerly, rest lazy", () => {
    expect(read("src/components/PublicProfile.tsx")).toContain("priority={compact || itemIndex < 2}");
    expect(read("src/components/CatalogueCard.tsx")).toContain('loading={priority ? "eager" : "lazy"}');
  });
});
