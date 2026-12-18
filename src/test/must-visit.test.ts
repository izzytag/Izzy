import { describe, expect, it } from "vitest";
import { MUST_VISIT_CITIES, MUST_VISIT_PATHS, mustVisitCity } from "@/lib/must-visit";
import { STATIC_SITEMAP_PATHS } from "@/lib/seo";

describe("must visit 2027 lists", () => {
  it("covers 10 Indian cities with 6 places each", () => {
    expect(MUST_VISIT_CITIES).toHaveLength(10);
    for (const city of MUST_VISIT_CITIES) {
      expect(city.places).toHaveLength(6);
      for (const place of city.places) {
        expect(place.name.length).toBeGreaterThan(2);
        expect(place.area.length).toBeGreaterThan(2);
        expect(place.why.length).toBeGreaterThan(20);
      }
    }
  });

  it("has unique slugs and resolves known cities only", () => {
    const slugs = MUST_VISIT_CITIES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(mustVisitCity("bhopal")?.name).toBe("Bhopal");
    expect(mustVisitCity("nowhere")).toBeUndefined();
  });

  it("puts hub and every city page in the sitemap", () => {
    for (const path of MUST_VISIT_PATHS) {
      expect(STATIC_SITEMAP_PATHS).toContain(path);
    }
  });
});
