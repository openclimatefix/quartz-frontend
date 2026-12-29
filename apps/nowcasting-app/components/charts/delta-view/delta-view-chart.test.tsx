/**
 * Entering the Delta view leaves the cursor where the user put it. Opening Delta with the cursor
 * ahead of the latest actuals used to move it back to the last period with a delta; that was
 * rejected (the cursor is never moved automatically), and the "No actuals yet" empty state
 * covers the situation instead.
 *
 * Everything around the component is stubbed: what is under test is whether rendering it writes
 * `selectedISOTime`, and the rows `useFormatChartData` returns are the only input that decides it.
 */
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import React from "react";
import { render, screen } from "@testing-library/react";

const rows = [
  { formattedDate: "2026-09-29T10:00", FORECAST: 9000, GENERATION: 9100, DELTA: 100 },
  { formattedDate: "2026-09-29T10:30", FORECAST: 9200, GENERATION: 9150, DELTA: -50 },
  { formattedDate: "2026-09-29T11:00", FORECAST: 9300 },
  { formattedDate: "2026-09-29T11:30", FORECAST: 9400 }
];

type Result = { data?: unknown; error?: unknown; isLoading?: boolean };
const LOADED: Result = { data: { values: [] } };
const NO_DELTAS = { gspDeltas: new Map(), isLoading: false, error: undefined as unknown };
let mockGeneration: Result = LOADED;
let mockForecast: Result = LOADED;
let mockGspDeltas = NO_DELTAS;
let mockChartSeries: { key: string; model: string }[] = [];
const mockUseNationalForecast = jest.fn((_scope: unknown, _opts: unknown) => mockForecast);
jest.mock("../../../hooks/data", () => ({
  __esModule: true,
  NATIONAL_REGION_TYPE: "national",
  useFocusedCountry: () => "GB",
  useGenerationSources: () => ({ data: [{ name: "pvlive_in_day", label: "PV Live" }] }),
  useLoadingState: () => ({}),
  useNationalChartSeries: () => mockChartSeries,
  useNationalForecast: (scope: unknown, opts: unknown) => mockUseNationalForecast(scope, opts),
  useNationalGeneration: () => mockGeneration
}));
jest.mock("../use-format-chart-data", () => ({ __esModule: true, default: () => rows }));
jest.mock("./use-gsp-deltas", () => ({
  __esModule: true,
  default: () => ({ ...mockGspDeltas, scope: null, window: undefined })
}));
jest.mock("../../hooks/use-and-update-selected-time", () => ({
  __esModule: true,
  useStopAndResetTime: () => ({ stopTime: () => {}, resetTime: () => {} })
}));
jest.mock("../pv-remix-chart", () => ({
  __esModule: true,
  GENERATION_CHART_KEYS: ["GENERATION", "GENERATION_UPDATED"]
}));
jest.mock("../remix-line", () => ({
  __esModule: true,
  default: () => null,
  plotInsetRightPx: () => 0
}));
jest.mock("../forecast-header", () => ({ __esModule: true, default: () => null }));
jest.mock("../gsp-pv-remix-chart", () => ({ __esModule: true, default: () => null }));
jest.mock("../../shell/chart-scrubber", () => ({ __esModule: true, default: () => null }));
jest.mock("../chart-legend", () => ({ __esModule: true, default: () => null }));
jest.mock("../DataLoadingChartStatus", () => ({ __esModule: true, default: () => null }));
jest.mock("../../icons/spinner", () => ({
  __esModule: true,
  default: () => <div data-testid="spinner" />
}));
jest.mock("./delta-buckets-ui", () => ({ __esModule: true, default: () => null }));
jest.mock("../../delta-forecast-label", () => ({ __esModule: true, default: () => null }));

import { getGlobalState, setGlobalState } from "../../helpers/globalState";
import { periodForLabel } from "../../../lib/time/cursor";
import DeltaChart from "./delta-view-chart";

describe("DeltaChart on entry", () => {
  beforeEach(() => {
    setGlobalState("timeNow", periodForLabel("2026-09-29T11:30:00.000Z", "GB").start);
    setGlobalState("selectedMapRegionIds" as never, [] as never);
  });

  test("leaves a cursor ahead of the actuals where it is", () => {
    // The period labelled 11:00: in range, with a forecast and no delta yet.
    const cursor = periodForLabel("2026-09-29T11:00:00.000Z", "GB").start;
    setGlobalState("selectedISOTime", cursor);

    render(<DeltaChart />);

    expect(getGlobalState("selectedISOTime")).toBe(cursor);
    // The existing empty state is what the user sees there.
    expect(screen.getByText(/No actuals yet for this time/)).toBeTruthy();
  });
});

describe("DeltaChart when generation is slow or failing", () => {
  const failed: Result = { error: new Error("520"), isLoading: false };
  const pending: Result = { isLoading: true };
  const inRange = periodForLabel("2026-09-29T11:00:00.000Z", "GB").start;

  beforeEach(() => {
    setGlobalState("selectedISOTime", inRange);
  });
  afterEach(() => {
    mockGeneration = LOADED;
    mockForecast = LOADED;
    mockGspDeltas = NO_DELTAS;
  });

  test("generation failed: the view shows, and the table says it failed", () => {
    mockGeneration = failed;
    mockGspDeltas = { ...NO_DELTAS, error: new Error("520") };
    render(<DeltaChart />);
    expect(screen.queryByTestId("spinner")).toBeNull();
    expect(screen.getByText(/Regional deltas failed to load/)).toBeTruthy();
    expect(screen.queryByText(/No actuals yet/)).toBeNull();
  });

  test("generation pending: the view shows, and the table says it is loading", () => {
    mockGeneration = pending;
    mockGspDeltas = { ...NO_DELTAS, isLoading: true };
    render(<DeltaChart />);
    expect(screen.queryByTestId("spinner")).toBeNull();
    expect(screen.getByText(/Loading regional deltas/)).toBeTruthy();
  });

  test("generation failed before the forecast arrives: still a spinner", () => {
    mockGeneration = failed;
    mockForecast = pending;
    render(<DeltaChart />);
    expect(screen.queryByTestId("spinner")).not.toBeNull();
  });

  test("regional deltas are listed even when national generation failed", () => {
    mockGeneration = failed;
    mockGspDeltas = {
      ...NO_DELTAS,
      gspDeltas: new Map([
        [
          "citr_1",
          {
            regionId: "67",
            gspRegion: "City Road",
            gspInstalledCapacity: 100,
            currentYield: 20,
            forecast: 10,
            delta: 10,
            deltaBucket: 1,
            deltaBucketKey: "POS1",
            dataKey: "POS1",
            deltaNormalized: "0.1"
          }
        ]
      ])
    };
    render(<DeltaChart />);
    expect(screen.queryByText(/failed to load|No actuals yet/)).toBeNull();
    // Both columns are drawn; the row itself depends on the bucket filter.
    expect(screen.queryAllByText(/City Road|for the current filters/).length).toBeGreaterThan(0);
  });

  test("an out-of-range cursor waits for actuals, then goes to the latest delta", () => {
    const outOfRange = "2026-09-20T10:00:00.000Z";
    setGlobalState("selectedISOTime", outOfRange);
    mockGeneration = pending;
    const view = render(<DeltaChart />);
    expect(getGlobalState("selectedISOTime")).toBe(outOfRange);

    mockGeneration = LOADED;
    view.rerender(<DeltaChart />);
    expect(getGlobalState("selectedISOTime")).toBe(
      periodForLabel("2026-09-29T10:30:00.000Z", "GB").start
    );
  });
});

describe("DeltaChart cloudcasting line", () => {
  const cloudcastingCalls = () =>
    mockUseNationalForecast.mock.calls.filter(
      ([, opts]) => (opts as { model?: string }).model === "blend_cloudcasting"
    );

  beforeEach(() => {
    mockUseNationalForecast.mockClear();
  });

  test("fetches cloudcasting when the product claim lets the series through", () => {
    mockChartSeries = [{ key: "BLEND_CLOUDCASTING", model: "blend_cloudcasting" }];
    render(<DeltaChart />);
    expect(cloudcastingCalls()[0][0]).toMatchObject({ country: "GB" });
  });

  test("fetches nothing for cloudcasting without the product claim", () => {
    mockChartSeries = [];
    render(<DeltaChart />);
    // Only the primary and N-hour forecasts are requested; the cloudcasting slot gets a null scope.
    const requested = mockUseNationalForecast.mock.calls.filter(([scope]) => scope !== null);
    expect(requested.map(([, opts]) => opts)).toEqual([
      { model: "blend" },
      { horizonMinutes: 240 }
    ]);
  });
});
