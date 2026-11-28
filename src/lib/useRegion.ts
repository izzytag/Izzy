import { useEffect, useState } from "react";
import { browserRegionFallback, regionFromCountryCode, type Region } from "./geo";
import { getVisitorCountry } from "./geo.functions";

/**
 * Visitor pricing region, without blocking the render.
 * On the client the timezone fallback is known synchronously, so it
 * is the initial state and the correct regional price renders on
 * first paint — no placeholder, no flicker. The server render has
 * no timezone and stays "loading" (price helpers show the safe
 * rest-of-world price there). The server geo-header country then
 * refines the region when that call returns; a failed/unknown
 * server check simply keeps the fallback.
 */
export type RegionState = Region | "loading";

export function useRegion(): RegionState {
  const [region, setRegion] = useState<RegionState>(() =>
    typeof window === "undefined" ? "loading" : browserRegionFallback(),
  );

  useEffect(() => {
    let cancelled = false;
    setRegion(browserRegionFallback());
    getVisitorCountry()
      .then(({ country }) => {
        if (cancelled) return;
        const refined = regionFromCountryCode(country);
        if (refined) setRegion(refined);
      })
      .catch(() => {
        // Keep the timezone fallback; never surface an error for pricing.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return region;
}
