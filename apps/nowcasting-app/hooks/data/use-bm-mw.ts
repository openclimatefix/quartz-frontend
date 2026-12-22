import { booleanPointInPolygon } from "@turf/turf";
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import useGlobalState from "../../components/helpers/globalState";
import { COUNTRY_CONFIG } from "../../config/countries";
import bmSolarUnits from "../../data/bm_solar_units.json";
import { useFocusedCountry } from "./use-countries";
import { useGeoAsset } from "./use-map-geometry";

// shortcut: BM output is assumed to track the PV around it per MW of capacity; replace with real
// BM unit data when the API serves it.
/** BM solar capacity in MW for the "incl. BM" lines, 0 when all are off. No names = national. */
export const useBmMw = (regionNames?: string[]): number => {
  const [visibleLines] = useGlobalState("visibleLines");
  const shown = useFocusedCountry() === "GB" && visibleLines.some((line) => line.endsWith("_BM"));
  // The map's own boundary file, from the same cache.
  const gsps = useGeoAsset<FeatureCollection<Polygon | MultiPolygon>>(
    shown && regionNames ? COUNTRY_CONFIG.GB.geo.gsp.url : undefined
  );
  if (!shown) return 0;
  const selected = gsps.data?.features.filter((gsp) =>
    regionNames?.includes(gsp.properties?.GSPs.toLowerCase())
  );
  return bmSolarUnits
    .filter(
      ({ longitude, latitude }) =>
        !regionNames || selected?.some((gsp) => booleanPointInPolygon([longitude, latitude], gsp))
    )
    .reduce((total, unit) => total + unit.capacityMw, 0);
};
