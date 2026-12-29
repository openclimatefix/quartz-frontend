import { describe, expect, jest, test } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { setGlobalState } from "../../components/helpers/globalState";
import gbRegionsGsp from "../../lib/api/v1/__fixtures__/gb-regions-gsp.json";
import { useBmHeadlineMw, useBmMapMw, useBmMw } from "./use-bm-mw";

// The shipped boundaries, so a farm with wrong coordinates fails here.
jest.mock("./use-map-geometry", () => ({
  __esModule: true,
  useGeoAsset: () => ({ data: jest.requireActual("../../public/geo/gb/gsp.json") })
}));

const bmMw = (country: string, visibleLines: string[], regionNames?: string[]) => {
  setGlobalState("focusedCountry", country);
  setGlobalState("visibleLines", visibleLines);
  return renderHook(() => useBmMw(regionNames)).result.current;
};

describe("useBmMw", () => {
  test("every farm's coordinates fall in a GSP the API serves", () => {
    const names = gbRegionsGsp.map((region) => region.name);
    const national = bmMw("GB", ["FORECAST_BM"]);
    expect(national).toBeGreaterThan(0);
    expect(bmMw("GB", ["FORECAST_BM"], names)).toBeCloseTo(national);
  });

  test("sums the farms in the selection, only for GB with a BM line on", () => {
    expect(bmMw("GB", ["GENERATION_BM"], ["kems_1", "citr_1"])).toBe(317);
    expect(bmMw("GB", ["FORECAST_BM"], [])).toBe(0);
    expect(bmMw("GB", ["FORECAST"])).toBe(0);
    expect(bmMw("NL", ["FORECAST_BM"])).toBe(0);
  });

  test("the setting drives the headline and map on its own, not the lines", () => {
    setGlobalState("focusedCountry", "GB");
    setGlobalState("visibleLines", ["FORECAST_BM"]);
    const headline = () => renderHook(() => useBmHeadlineMw(["kems_1"])).result.current;
    const map = (country: string) => renderHook(() => useBmMapMw(country)).result.current;
    setGlobalState("includeBm", false);
    expect(headline()).toBe(0);
    setGlobalState("includeBm", true);
    expect(headline()).toBe(317);
    expect(map("GB").kems_1).toBe(317);
    setGlobalState("visibleLines", []);
    expect(renderHook(() => useBmMw()).result.current).toBe(0);
  });
});
