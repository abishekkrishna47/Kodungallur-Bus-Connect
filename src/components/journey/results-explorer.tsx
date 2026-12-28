"use client";

import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  applyFilters,
  countFor,
  FILTER_GROUPS,
  FILTER_OPTIONS,
  hiddenAsUnknown,
  NO_FILTERS,
  SORTS,
  sortDepartures,
  writeFilters,
  type FilterGroup,
  type Filters,
  type Sort,
} from "@/domain/filters";
import { unpackDepartures } from "@/domain/pack";
import type { Departure, Place } from "@/domain/types";
import { getDictionary, type Dictionary } from "@/i18n";
import { fill, type Locale } from "@/i18n/config";
import { DepartureList } from "../schedule/departure-list";
import { primaryButton, secondaryButton } from "../ui/button-styles";
import { EmptyState } from "../ui/empty-state";

function optionLabel(t: Dictionary, group: FilterGroup, option: string): string {
  const labels: Record<string, string> = group === "type" ? t.category : t.results[group];
  return labels[option] ?? option;
}

/** Long lists open in steps. This keeps pages light for phones and for the server. */
const PAGE_SIZE = 12;

/** Filters and sorts on the phone itself, so changes are instant even on a slow connection. */
export function ResultsExplorer({
  packed,
  places,
  locale,
  initialFilters,
  timeNow,
  tomorrowHref,
}: {
  /** From packDepartures(). */
  packed: string;
  places: Place[];
  locale: Locale;
  initialFilters: Filters;
  /** "HH:MM" when the journey is today, so buses that have left can be set aside. */
  timeNow?: string;
  tomorrowHref: string;
}) {
  const t = getDictionary(locale);
  const departures = useMemo(() => unpackDepartures(packed), [packed]);
  const [filters, setFilters] = useState(initialFilters);
  const [panelOpen, setPanelOpen] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);

  const matching = applyFilters(departures, filters);
  const hasLeft = (bus: Departure) => timeNow !== undefined && bus.departureTime < timeNow;
  const earlier = matching.filter(hasLeft).length;
  const shown = sortDepartures(
    showEarlier ? matching : matching.filter((bus) => !hasLeft(bus)),
    filters.sort,
  );
  const active = FILTER_GROUPS.reduce((sum, group) => sum + filters[group].length, 0);
  const unknown = hiddenAsUnknown(departures, filters);

  /** Keeps the address in step, so a filtered list can be shared or reloaded. */
  function update(next: Filters) {
    setFilters(next);
    setLimit(PAGE_SIZE);
    const query = writeFilters(new URLSearchParams(window.location.search), next);
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
  }

  function toggle(group: FilterGroup, option: string) {
    const chosen = filters[group];
    update({
      ...filters,
      [group]: chosen.includes(option) ? chosen.filter((o) => o !== option) : [...chosen, option],
    });
  }

  const clearButton = (
    <button
      type="button"
      onClick={() => update({ ...NO_FILTERS, sort: filters.sort })}
      className={secondaryButton}
    >
      {t.results.clear}
    </button>
  );

  return (
    <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <div>
        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls="filters"
          onClick={() => setPanelOpen(!panelOpen)}
          className={`${secondaryButton} w-full lg:hidden`}
        >
          <SlidersHorizontal className="size-5" aria-hidden="true" />
          {active > 0 ? fill(t.results.filtersOn, { count: active }) : t.results.filters}
        </button>
        <div
          id="filters"
          className={`${panelOpen ? "" : "hidden"} mt-3 space-y-6 rounded-card bg-mist p-5 lg:mt-0 lg:block`}
        >
          {FILTER_GROUPS.map((group) => (
            <fieldset key={group}>
              <legend className="font-semibold">{t.results.groups[group]}</legend>
              <div className="mt-1.5">
                {FILTER_OPTIONS[group].map((option) => {
                  const count = countFor(departures, group, option);
                  const checked = filters[group].includes(option);
                  const disabled = count === 0 && !checked;
                  return (
                    <label
                      key={option}
                      className={`flex min-h-11 items-center gap-3 lg:min-h-9 ${disabled ? "text-slate" : "cursor-pointer"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggle(group, option)}
                        className="size-5 shrink-0 accent-board"
                      />
                      <span className="grow leading-snug">{optionLabel(t, group, option)}</span>
                      <span className="text-slate tabular-nums">{count}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {active > 0 && clearButton}
        </div>
      </div>

      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status">
            {shown.length === departures.length
              ? fill(t.results.found, { count: departures.length })
              : fill(t.results.showing, { shown: shown.length, count: departures.length })}
          </p>
          <label className="flex max-w-full flex-wrap items-center gap-2 text-slate">
            {t.results.sort}
            <select
              value={filters.sort}
              onChange={(event) => update({ ...filters, sort: event.target.value as Sort })}
              className="h-11 max-w-full rounded-control border border-slate/50 bg-paper px-3 font-semibold text-ink"
            >
              {SORTS.map((sort) => (
                <option key={sort} value={sort}>
                  {t.results.sorts[sort]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {matching.length === 0 ? (
          <EmptyState title={t.results.noneMatch} body={t.results.noneMatchBody}>
            {clearButton}
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState title={t.results.allLeft} body={t.results.allLeftBody}>
            <Link href={tomorrowHref} className={primaryButton}>
              {t.results.tomorrow}
            </Link>
          </EmptyState>
        ) : (
          <DepartureList
            departures={shown.slice(0, limit)}
            places={places}
            locale={locale}
            t={t}
            leftBefore={timeNow}
          />
        )}

        {shown.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + 24)}
            className={`${secondaryButton} mt-5 w-full`}
          >
            {fill(t.results.more, { count: shown.length - limit })}
          </button>
        )}
        {filters.sort === "shortest" && shown.some((bus) => bus.durationMinutes === null) && (
          <p className="mt-3 text-slate">{t.results.unknownLast}</p>
        )}
        {unknown > 0 && (
          <p className="mt-3 text-slate">{fill(t.results.unknownHidden, { count: unknown })}</p>
        )}
        {earlier > 0 && (
          <button
            type="button"
            aria-pressed={showEarlier}
            onClick={() => setShowEarlier(!showEarlier)}
            className={`${secondaryButton} mt-5`}
          >
            {showEarlier ? t.results.hideEarlier : fill(t.results.showEarlier, { count: earlier })}
          </button>
        )}
      </div>
    </div>
  );
}
