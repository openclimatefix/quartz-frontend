import { useMemo } from "react";
import { booleanPointInPolygon } from "@turf/turf";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import useGlobalState from "../../components/helpers/globalState";
import { COUNTRY_CONFIG } from "../../config/countries";
import bmSolarUnits from "../../data/bm_solar_units.json";
import { useFocusedCountry } from "./use-countries";
import { useGeoAsset } from "./use-map-geometry";

// shortcut: BM output is assumed to track the PV around it per MW of capacity; replace with real
// BM unit data when the API serves it.
const TOTAL_BM_MW = bmSolarUnits.reduce((total, unit) => total + unit.capacityMw, 0);

const useMwByGsp = (on: boolean): Record<string, number> => {
  // The map's own boundary file, from the same cache.
  const { data } = useGeoAsset<FeatureCollection<Polygon | MultiPolygon>>(
    on ? COUNTRY_CONFIG.GB.geo.gsp.url : undefined
  );
  return useMemo(() => {
    const mwByGsp: Record<string, number> = {};
    for (const { longitude, latitude, capacityMw } of bmSolarUnits) {
      const gsp = data?.features.find((f) => booleanPointInPolygon([longitude, latitude], f));
      const name = gsp?.properties?.GSPs.toLowerCase();
      if (name) mwByGsp[name] = (mwByGsp[name] ?? 0) + capacityMw;
    }
    return mwByGsp;
  }, [data]);
};

const useMw = (on: boolean, regionNames?: string[]): number => {
  const shown = useFocusedCountry() === "GB" && on;
  const mwByGsp = useMwByGsp(shown && !!regionNames);
  if (!shown) return 0;
  if (!regionNames) return TOTAL_BM_MW;
  return regionNames.reduce((total, name) => total + (mwByGsp[name] ?? 0), 0);
};

/** BM solar capacity in MW for the "incl. BM" lines, 0 when all are off. No names = national. */
export const useBmMw = (regionNames?: string[]): number => {
  const [visibleLines] = useGlobalState("visibleLines");
  return useMw(
    visibleLines.some((line) => line.endsWith("_BM")),
    regionNames
  );
};

/** The same for the headlines, 0 when the "Include BM units" setting is off. */
export const useBmHeadlineMw = (regionNames?: string[]): number =>
  useMw(useGlobalState("includeBm")[0], regionNames);

/** BM solar capacity in MW by GSP for a group's chart, which has both the headline and the lines. */
export const useBmGroupMw = (): Record<string, number> => {
  const [includeBm] = useGlobalState("includeBm");
  const [visibleLines] = useGlobalState("visibleLines");
  const on = includeBm || visibleLines.some((line) => line.endsWith("_BM"));
  return useMwByGsp(useFocusedCountry() === "GB" && on);
};

/** BM solar capacity in MW by GSP for the map, empty when the setting is off. */
export const useBmMapMw = (country: string | null): Record<string, number> =>
  useMwByGsp(useGlobalState("includeBm")[0] && country === "GB");
