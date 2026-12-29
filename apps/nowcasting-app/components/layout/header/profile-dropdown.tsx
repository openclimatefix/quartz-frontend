import React, { Fragment, useEffect, useMemo, useState } from "react";
import { Menu, Transition } from "@headlessui/react";
import { useUser } from "@auth0/nextjs-auth0/client";
import pkg from "../../../package.json";
import { classNames } from "../../helpers/utils";
import { useCountryFormatting } from "../../../hooks/data/use-country-format";
import Link from "next/link";
import Tooltip from "../../tooltip";
import useGlobalState from "../../helpers/globalState";
import { Checkmark, ExternalLinkIcon } from "../../icons/icons";
import {
  CookieStorageKeys,
  getBooleanSettingFromCookieStorage,
  setBooleanSettingInLocalStorage
} from "../../helpers/cookieStorage";
import { csvLabelsFor, downloadNationalCsv } from "../../helpers/csvDownload";
import { CSVDownloadModal, CSVColumn } from "./csvDownloadModal";
import {
  NATIONAL_REGION_TYPE,
  useFocusedCountry,
  useGenerationSources,
  useNationalChartSeries,
  useNationalForecast,
  useNationalGeneration
} from "../../../hooks/data";
import type { Scope } from "../../../lib/domain/types";
import { forecastSeriesModel, getCountryConfig } from "../../../config/countries";
const { version } = pkg;

const ProfileDropDown = () => {
  const { user } = useUser();
  // Read rather than passed down: the header no longer knows or cares which view is showing
  // since the three-way switcher went (contract §2), and this menu is the last thing in the
  // header that asks "are we on the sites route" (`isSitesChart`) or "is a comparison active"
  // (`comparison`) — the two facts `view` used to fold into one value.
  const [isSitesChart] = useGlobalState("isSitesChart");
  const [comparison] = useGlobalState("comparison");
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showNHourView, setShowNHourView] = useGlobalState("showNHourView");
  const [nHourForecast] = useGlobalState("nHourForecast");
  const [dashboardMode, setDashboardMode] = useGlobalState("dashboardMode");
  const [includeBm, setIncludeBm] = useGlobalState("includeBm");
  const [pLevels] = useGlobalState("pLevels");
  const { timezone } = useCountryFormatting();
  const canDownloadCsv = !isSitesChart;

  // The CSV's own fetches, per the data-layer contract's "call the hooks you need where you
  // need them" — this is the last consumer of `CombinedData`'s national fields, so the prop
  // deletes itself here rather than being threaded down from `Header`.
  const focusedCountry = useFocusedCountry();
  const countryConfig = getCountryConfig(focusedCountry);
  // Same convention as the national chart and the delta view's top chart: the country's first
  // configured series is the primary one the CSV's "Current Forecast" column reflects.
  const primarySeries = countryConfig?.nationalChartSeries?.[0];
  const nationalScope: Scope | null = focusedCountry
    ? { country: focusedCountry, source: "solar", regionType: NATIONAL_REGION_TYPE }
    : null;

  // Start only — see the note in `pv-remix-chart.tsx`. Pinning `end` here would clip the
  // CSV's forward horizon to ~26h instead of the API's +48h. Same window the national chart
  // pins, so these are the same SWR keys the chart has already warmed.

  const forecast = useNationalForecast(nationalScope, {
    model: primarySeries ? forecastSeriesModel(primarySeries) : undefined
  });

  const cloudcastingSeries = useNationalChartSeries(focusedCountry).find(
    (s) => s.key === "BLEND_CLOUDCASTING"
  );
  const cloudcasting = useNationalForecast(cloudcastingSeries ? nationalScope : null, {
    model: cloudcastingSeries && forecastSeriesModel(cloudcastingSeries)
  });

  const generationSources = useGenerationSources(nationalScope);
  const observers = useMemo(
    () => (generationSources.data ?? []).map((source) => source.name),
    [generationSources.data]
  );
  const csvLabels = useMemo(
    () => csvLabelsFor(countryConfig, generationSources.data ?? []),
    [countryConfig, generationSources.data]
  );
  const generationInitial = useNationalGeneration(
    observers[0] === undefined ? null : nationalScope,
    { observer: observers[0] }
  );
  const generationUpdated = useNationalGeneration(
    observers[1] === undefined ? null : nationalScope,
    { observer: observers[1] }
  );

  // Matches v0: the N-hour series is only fetched — and so only ever populates the CSV's
  // N-hour column — while the N-hour view is switched on.
  const nHour = useNationalForecast(showNHourView ? nationalScope : null, {
    horizonMinutes: nHourForecast * 60
  });

  const handleDownload = (selectedColumns: CSVColumn[]) => {
    // The CSV's datetimes and settlement periods are read as wall-clock time in the country
    // the data is for, not in whatever zone the person downloading it happens to sit in.
    downloadNationalCsv(
      {
        forecast: forecast.data,
        generationInitial: generationInitial.data,
        generationUpdated: generationUpdated.data,
        nHour: nHour.data,
        cloudcasting: cloudcasting.data
      },
      selectedColumns,
      nHourForecast,
      pLevels,
      timezone,
      focusedCountry,
      csvLabels
    );
  };

  const toggleDashboardMode = () => {
    setDashboardMode(!dashboardMode);
    setBooleanSettingInLocalStorage(CookieStorageKeys.DASHBOARD_MODE, !dashboardMode);
  };
  const toggle4hView = () => {
    setShowNHourView(!showNHourView);
    setBooleanSettingInLocalStorage(CookieStorageKeys.N_HOUR_VIEW, !showNHourView);
  };
  // Check cookies for the N-hour view setting and update the state if it's different
  // Doing this here on client-side because the user's cookies are not available on the server,
  // and React doesn't like it when the state is updated during hydration between server and client.
  useEffect(() => {
    // Also default to true if no cookie is set
    const showNHourViewLocal = getBooleanSettingFromCookieStorage(
      CookieStorageKeys.N_HOUR_VIEW,
      true
    );
    if (showNHourViewLocal !== showNHourView) {
      setShowNHourView(showNHourViewLocal);
    }
  }, []);

  return (
    <>
      <Menu as="div" className="relative z-20 ml-3">
        <div>
          <Menu.Button className="flex text-sm bg-surface-raised rounded-full overflow-hidden focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-danube-500">
            <span className="sr-only">Open user menu</span>
            <img className="w-8 h-8" src={(user && user.picture) || ""} alt="" />
          </Menu.Button>
        </div>
        <Transition
          as={Fragment}
          enter="transition ease-out duration-200"
          enterFrom="transform opacity-0 scale-95"
          enterTo="transform opacity-100 scale-100"
          leave="transition ease-in duration-75"
          leaveFrom="transform opacity-100 scale-100"
          leaveTo="transform opacity-0 scale-95"
        >
          <Menu.Items className="absolute right-0 top-12 w-52 py-1 origin-top-right bg-surface-raised rounded-md shadow-lg ring-1 ring-edge focus:outline-none">
            <Menu.Item>
              {({ active }) => (
                <div
                  className={classNames(
                    active ? "bg-surface-panel" : "",
                    "flex items-end justify-end px-4 py-2 text-sm text-content-secondary relative"
                  )}
                >
                  {showNHourView && (
                    <span className="flex items-center">
                      <Checkmark />
                    </span>
                  )}
                  <button
                    id={"UserMenu-NhViewBtn"}
                    onClick={toggle4hView}
                    className="ml-1 text-sm  font-medium text-content"
                  >
                    {`N-hour forecast`}
                  </button>
                </div>
              )}
            </Menu.Item>
            <Menu.Item>
              {({ active }) => (
                <div
                  className={classNames(
                    active ? "bg-surface-panel" : "",
                    "flex items-end justify-end px-4 py-2 text-sm text-content-secondary relative"
                  )}
                >
                  {dashboardMode && (
                    <span className="flex items-center">
                      <Checkmark />
                    </span>
                  )}
                  <button
                    id={"UserMenu-DashboardModeBtn"}
                    onClick={(e) => {
                      e.preventDefault();
                      toggleDashboardMode();
                    }}
                    className="ml-1 text-sm font-medium text-content"
                  >
                    {`Dashboard mode`}
                  </button>
                </div>
              )}
            </Menu.Item>
            {focusedCountry === "GB" && (
              <Menu.Item>
                {({ active }) => (
                  <div
                    className={classNames(
                      active ? "bg-surface-panel" : "",
                      "flex items-end justify-end px-4 py-2 text-sm text-content-secondary relative"
                    )}
                  >
                    {includeBm && (
                      <span className="flex items-center">
                        <Checkmark />
                      </span>
                    )}
                    <button
                      id={"UserMenu-IncludeBmBtn"}
                      onClick={() => setIncludeBm(!includeBm)}
                      className="ml-1 text-sm font-medium text-content"
                    >
                      Include BM units
                    </button>
                  </div>
                )}
              </Menu.Item>
            )}
            {/* Constraint boundaries and the p-level settings modal both left this menu in
                Phase 6: they are "how it is drawn", so they live in the display rail now
                (contract §6). The modal held nothing else and is gone with them. */}

            {canDownloadCsv && (
              <>
                <div className="w-full border-t border-edge" />
                <Menu.Item>
                  {({ active }) => (
                    <div
                      className={classNames(
                        active ? "bg-surface-panel" : "",
                        "flex items-end justify-end px-4 py-2 text-sm text-content-secondary relative"
                      )}
                    >
                      <button
                        id={"UserMenu-DownloadCsvBtn"}
                        onClick={() => setShowDownloadModal(true)}
                        className="ml-1 text-sm font-medium text-content"
                      >
                        {`Download CSV...`}
                      </button>
                    </div>
                  )}
                </Menu.Item>
              </>
            )}

            <div className="w-full border-t border-edge" />

            <Menu.Item>
              <div className="px-4 pt-3 text-content text-right">
                <a
                  id={"UserMenu-DocumentationBtn"}
                  href="https://openclimatefix.notion.site/OCF-Energy-Documentation-0d718915650e4f098470d695aa3494bf"
                >
                  Documentation{" "}
                  <ExternalLinkIcon className="inline-block w-3 h-3 ml-[6px] mb-[1px] self-center text-inherit color-black" />
                </a>
              </div>
            </Menu.Item>
            <Menu.Item>
              <div className="px-4 pt-3 text-content text-right">
                <Tooltip
                  tip={
                    <div
                      onClick={() => {
                        var copyText = "support@ocf.energy";
                        navigator.clipboard.writeText(copyText);
                      }}
                      className="cursor-pointer"
                      title="Copy Email to Clipboard"
                    >
                      Click to email OCF at <span>support@ocf.energy</span>
                    </div>
                  }
                  position="middle"
                  className={"text-right"}
                  fullWidth
                >
                  <a
                    id={"UserMenu-ContactBtn"}
                    href="mailto:support@ocf.energy?subject=OCF%20Energy%20Support%20Request"
                  >
                    Contact{" "}
                    <ExternalLinkIcon className="inline-block w-3 h-3 ml-[6px] mb-[1px] self-center text-inherit color-black" />
                  </a>
                </Tooltip>
              </div>
            </Menu.Item>
            <Menu.Item>
              <div className="px-4 py-3 text-content text-right">
                <a
                  id={"UserMenu-FeedbackBtn"}
                  href="https://docs.google.com/forms/d/e/1FAIpQLSf08XJPFwsNHxYiHUTV4g9CHWQzxAn0gSiAXXFkaI_3wjpNWw/viewform"
                  target="_blank"
                  rel="noreferrer"
                >
                  Give feedback{" "}
                  <ExternalLinkIcon className="inline-block w-3 h-3 ml-[6px] mb-[1px] self-center text-inherit color-black" />
                </a>
              </div>
            </Menu.Item>

            <div className="w-full border-t border-edge" />

            <div className="px-4 pt-3">
              <p
                id={"UserMenu-Version"}
                className="text-xs font-medium text-content-muted truncate"
              >
                Version {version}
              </p>
            </div>
            <div id={"UserMenu-SignedInText"} className="px-4 py-3 border-b border-edge">
              <p className="text-xs text-content-muted">Signed in as</p>
              <p className="text-xs font-medium text-content-muted truncate">
                {user && user.email}
              </p>
            </div>

            <Menu.Item>
              {({ active }) => (
                <div
                  className={classNames(
                    active ? "bg-surface-panel" : "",
                    "block px-4 py-2 text-sm text-content"
                  )}
                >
                  <Link href="/api/auth/logout" legacyBehavior>
                    <a id={"UserMenu-LogoutBtn"}>Sign out</a>
                  </Link>
                </div>
              )}
            </Menu.Item>
          </Menu.Items>
        </Transition>
      </Menu>

      <CSVDownloadModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        onDownload={handleDownload}
        nHourForecast={nHourForecast}
        comparisonActive={!!comparison}
        labels={csvLabels}
        hasCloudcasting={!!cloudcastingSeries}
      />
    </>
  );
};

export default ProfileDropDown;
