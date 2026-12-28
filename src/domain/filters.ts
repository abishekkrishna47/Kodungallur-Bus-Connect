import { toMinutes } from "./time";
import { BUS_CATEGORIES, type Departure } from "./types";

/** Kerala clock hours. Night runs past midnight. */
export const TIMES_OF_DAY = ["morning", "afternoon", "evening", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export const SORTS = ["earliest", "latest", "shortest"] as const;
export type Sort = (typeof SORTS)[number];

/** Every filter group and its choices. Within a group any choice matches; groups combine. */
export const FILTER_OPTIONS = {
  operator: ["ksrtc", "private"],
  type: BUS_CATEGORIES,
  ac: ["ac", "non_ac"],
  time: TIMES_OF_DAY,
} as const;
export type FilterGroup = keyof typeof FILTER_OPTIONS;
export const FILTER_GROUPS = Object.keys(FILTER_OPTIONS) as FilterGroup[];

export type Filters = Record<FilterGroup, string[]> & { sort: Sort };
export const NO_FILTERS: Filters = { operator: [], type: [], ac: [], time: [], sort: "earliest" };

export function timeOfDay(time: string): TimeOfDay {
  const hour = Math.floor(toMinutes(time) / 60);
  if (hour >= 4 && hour < 12) return "morning";
  if (hour >= 12 && hour < 16) return "afternoon";
  if (hour >= 16 && hour < 20) return "evening";
  return "night";
}

/** The choice a bus falls under, or null when we do not know. */
function valueOf(bus: Departure, group: FilterGroup): string | null {
  switch (group) {
    case "operator":
      return bus.operatorType;
    case "type":
      return bus.category;
    case "ac":
      return bus.airConditioned === null ? null : bus.airConditioned ? "ac" : "non_ac";
    case "time":
      return timeOfDay(bus.departureTime);
  }
}

export function applyFilters(buses: Departure[], filters: Filters): Departure[] {
  return buses.filter((bus) =>
    FILTER_GROUPS.every((group) => {
      const wanted = filters[group];
      const value = valueOf(bus, group);
      return wanted.length === 0 || (value !== null && wanted.includes(value));
    }),
  );
}

export function countFor(buses: Departure[], group: FilterGroup, option: string): number {
  return buses.filter((bus) => valueOf(bus, group) === option).length;
}

/** Buses hidden only because a detail being filtered on is not known. */
export function hiddenAsUnknown(buses: Departure[], filters: Filters): number {
  const active = FILTER_GROUPS.filter((group) => filters[group].length > 0);
  return buses.filter(
    (bus) =>
      active.some((group) => valueOf(bus, group) === null) &&
      active.every((group) => {
        const value = valueOf(bus, group);
        return value === null || filters[group].includes(value);
      }),
  ).length;
}

/** Unknown journey times go last when sorting by the shortest journey. */
export function sortDepartures<T extends Departure>(buses: T[], sort: Sort): T[] {
  const byTime = (a: T, b: T) => a.departureTime.localeCompare(b.departureTime);
  if (sort === "latest") return buses.toSorted((a, b) => byTime(b, a));
  if (sort === "shortest") {
    const length = (bus: T) => bus.durationMinutes ?? Number.MAX_SAFE_INTEGER;
    return buses.toSorted((a, b) => length(a) - length(b) || byTime(a, b));
  }
  return buses.toSorted(byTime);
}

/** Reads filters from the address and drops anything that is not a real choice. */
export function parseFilters(params: Record<string, string | string[] | undefined>): Filters {
  const read = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.slice(0, 200).split(",") : [];
  };
  const pick = (group: FilterGroup) => {
    const asked = read(group);
    return FILTER_OPTIONS[group].filter((option) => asked.includes(option));
  };
  return {
    operator: pick("operator"),
    type: pick("type"),
    ac: pick("ac"),
    time: pick("time"),
    sort: SORTS.find((sort) => sort === read("sort")[0]) ?? "earliest",
  };
}

/** Writes filters into an address, leaving out everything at its default. */
export function writeFilters(params: URLSearchParams, filters: Filters): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const group of FILTER_GROUPS) {
    if (filters[group].length > 0) next.set(group, filters[group].join(","));
    else next.delete(group);
  }
  if (filters.sort !== "earliest") next.set("sort", filters.sort);
  else next.delete("sort");
  return next;
}
