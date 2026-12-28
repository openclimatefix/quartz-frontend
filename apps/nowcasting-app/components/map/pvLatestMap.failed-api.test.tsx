/** Incident 2026-11-23: `/generation/period` answered 520 and "Failed to load" replaced the map. */
import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, test } from "@jest/globals";
import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { SWRConfig } from "swr";

jest.mock("next/router", () => ({ __esModule: true, default: { push: jest.fn() } }));
jest.mock("@sentry/nextjs", () => ({ __esModule: true, captureException: jest.fn() }));
jest.mock("@auth0/nextjs-auth0/client", () => ({
  __esModule: true,
  useUser: () => ({ user: null, isLoading: false, error: undefined })
}));
jest.mock("../../hooks/data/use-map-geometry", () => {
  const geometry = { type: "FeatureCollection", features: [] };
  return {
    __esModule: true,
    useMapGeometry: () => ({ geometry, groupings: undefined, isLoading: false, error: undefined })
  };
});
// The constraints overlay is a static file with no server here.
jest.mock("../../lib/geo/assets", () => ({
  __esModule: true,
  loadGeoAsset: () => Promise.resolve({ type: "FeatureCollection", features: [] })
}));
// Mapbox needs WebGL; everything else, including the failure screen, is real.
jest.mock("./index", () => ({
  __esModule: true,
  Map: () => <div data-testid="map" />,
  FailedStateMap: (jest.requireActual("./failedState") as { default: unknown }).default,
  LoadStateMap: () => null
}));

import countries from "../../lib/api/v1/__fixtures__/countries.json";
import forecastPeriod from "../../lib/api/v1/__fixtures__/gb-gsp-forecasts-period.json";
import generationPeriod from "../../lib/api/v1/__fixtures__/gb-gsp-generation-period.json";
import regions from "../../lib/api/v1/__fixtures__/gb-regions-gsp.json";
import { resetTokenCache } from "../../lib/api/auth/token";
import PvLatestMap from "./pvLatestMap";
import { ActiveUnit } from "./types";

const V1 = "https://api.ocf.energy/v1";
const FORECAST = `${V1}/GB/solar/forecasts/period`;
const GENERATION = `${V1}/GB/solar/generation/period`;

let answered: string[] = [];
const cloudflare520 = (url: string) =>
  http.get(url, () => {
    answered.push(url);
    return HttpResponse.html("<html>520</html>", { status: 520 });
  });

const server = setupServer(
  http.get("/api/get_token", () => HttpResponse.json({ accessToken: "test-token" })),
  http.get(`${V1}/countries`, () => HttpResponse.json(countries)),
  http.get(`${V1}/GB/solar/regions`, () => HttpResponse.json(regions)),
  http.get(FORECAST, () => {
    answered.push(FORECAST);
    return HttpResponse.json(forecastPeriod);
  }),
  http.get(GENERATION, () => {
    answered.push(GENERATION);
    return HttpResponse.json(generationPeriod);
  })
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  resetTokenCache();
  answered = [];
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const renderMap = () =>
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <PvLatestMap activeUnit={ActiveUnit.MW} setActiveUnit={() => undefined} />
    </SWRConfig>
  );
/** Wait for `url` to be answered, then let React settle. */
const settled = async (url: string) => {
  await waitFor(() => expect(answered).toContain(url));
  await act(() => delay(200));
};
const expectMap = () => {
  expect(screen.queryByText("Failed to load")).toBeNull();
  expect(screen.queryByTestId("map")).not.toBeNull();
};

test("control: forecast still loading, generation fine: map stays", async () => {
  server.use(http.get(FORECAST, () => delay("infinite")));
  renderMap();
  await settled(GENERATION);
  expectMap();
});

test("generation 520 while the forecast is still loading: map stays", async () => {
  server.use(
    cloudflare520(GENERATION),
    http.get(FORECAST, () => delay("infinite"))
  );
  renderMap();
  await settled(GENERATION);
  expectMap();
});

test("forecast 520: the failure screen is shown", async () => {
  server.use(cloudflare520(FORECAST));
  renderMap();
  await settled(FORECAST);
  expect(screen.queryByText("Failed to load")).not.toBeNull();
});
