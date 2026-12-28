import { afterEach, expect, test } from "@jest/globals";
import React from "react";
import { act, render, screen } from "@testing-library/react";

import { setGlobalState } from "../helpers/globalState";
import CountryCoverageBanner from "./country-coverage-banner";

afterEach(() => act(() => setGlobalState("coverageGaps", [])));

test("failed actuals and unreported actuals read differently", () => {
  setGlobalState("coverageGaps", [
    { code: "GB", state: "actuals-failed", metric: "delta" },
    { code: "NL", state: "no-data", metric: "delta" }
  ]);
  render(<CountryCoverageBanner />);
  expect(screen.getByText("Actuals failed to load").parentElement?.textContent).toContain("GB");
  expect(screen.getByText("No actuals yet for this time").parentElement?.textContent).toContain(
    "NL"
  );
});
