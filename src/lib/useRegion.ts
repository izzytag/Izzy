import { useEffect, useState } from "react";
import { browserRegionFallback, regionFromCountryCode, type Region } from "./geo";
import { getVisitorCountry } from "./geo.functions";

/**
 * Visitor pricing region, without blocking the render.
 * Starts as "loading" (pages show a neutral "Pro — monthly" placeholder,
 * never both prices), then resolves immediately to the timezone fallback
 * and refines to the server's geo-header country when that call returns.
 * A failed/unknown server check simply keeps the fallback.
 */
export type RegionState = Region | "loading";

/**
 * `initialRegion` comes from the server (geo header) when a route loader
 * resolved it during SSR, so the server HTML already carries the real
 * Pro price. When it is set, the client fallback is skipped — the
 * server's country signal is authoritative. When it is null/undefined,
 * behaviour is unchanged: "loading", then timezone, then server refine.
 */
export function useRegion(initialRegion?: Region | null): RegionState {
  const [region, setRegion] = useState<RegionState>(initialRegion ?? "loading");

  useEffect(() => {
    if (initialRegion != null) return;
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
  }, [initialRegion]);

  return region;
}
