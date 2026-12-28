import { describe, expect, it } from "vitest";
import { findPlace, places, searchPlaces } from "@/data/places";
import { sampleRepository } from "@/data/sample-repository";
import { nextDepartures } from "@/domain/departures";
import {
  applyFilters,
  hiddenAsUnknown,
  NO_FILTERS,
  parseFilters,
  sortDepartures,
  timeOfDay,
  writeFilters,
} from "@/domain/filters";
import { findJourney } from "@/domain/route";
import { parseJourney } from "@/domain/journey";
import { formatTime, isIsoDate, kolkataNow, nextDate, toMinutes } from "@/domain/time";
import { fill, localePath, stripLocale } from "@/i18n/config";
import { en } from "@/i18n/en";
import { ml } from "@/i18n/ml";
import { allowsSampleData, envSchema } from "@/lib/env-schema";

const TODAY = "2026-12-28";

describe("Kerala time", () => {
  it("uses the Kerala date when UTC is still on the day before", () => {
    expect(kolkataNow(new Date("2026-12-28T18:45:00Z"))).toEqual({
      date: "2026-12-29",
      minutes: 15,
    });
  });
  it("finds the next date across a year end", () => {
    expect(nextDate("2026-12-31")).toBe("2027-01-01");
  });
  it("formats noon and midnight correctly", () => {
    expect([formatTime("00:05"), formatTime("12:00"), formatTime("17:44")]).toEqual([
      "12:05 AM",
      "12:00 PM",
      "5:44 PM",
    ]);
  });
  it("rejects times and dates that do not exist", () => {
    expect(() => toMinutes("24:00")).toThrow();
    expect(isIsoDate("2026-02-30")).toBe(false);
  });
});

describe("departures", () => {
  it("lists the soonest first, wraps past midnight and hides discontinued buses", async () => {
    const all = await sampleRepository.departuresFrom("kodungallur", TODAY, { limit: 99 });
    const next = nextDepartures(all, all, toMinutes("20:00"), 3);
    expect(next.map((d) => d.departureTime)).toEqual(["21:22", "02:22", "05:11"]);
    expect(nextDepartures(all, all, 0, 99).some((d) => d.status === "discontinued")).toBe(false);
  });
  it("shows only verified records as recently verified", async () => {
    const recent = await sampleRepository.recentlyVerified(9);
    expect(recent.map((d) => d.lastVerifiedOn)).toEqual(["2026-12-20", "2026-12-18", "2026-12-14"]);
  });
  it("marks every sample record as sample and uses known places", async () => {
    for (const d of await sampleRepository.departuresFrom("kodungallur", TODAY, { limit: 99 })) {
      expect(d.isSample).toBe(true);
      expect(d.operatorName).toMatch(/^Sample/);
      for (const slug of [d.fromSlug, d.toSlug, ...d.viaSlugs])
        expect(findPlace(places, slug)).not.toBeNull();
    }
  });
});

describe("sample journeys", () => {
  const go = async (from: string, to: string, date = TODAY) =>
    (await sampleRepository.departuresBetween(from, to, date)).map((b) => b.departureTime);
  it("finds intermediate journeys one way only", async () => {
    expect(await go("mala", "thrissur")).toEqual(["08:08"]);
    expect(await go("thrissur", "mala")).toEqual([]);
    expect(await go("north-paravur", "guruvayur")).toEqual(["06:44"]);
    expect(await go("vellangallur", "kodungallur")).toEqual(["17:22"]);
  });
  it("keeps a bus with an unknown boarding time apart", async () => {
    expect(await go("vellangallur", "thrissur")).toEqual([]);
    const untimed = await sampleRepository.untimedBetween("vellangallur", "thrissur", TODAY);
    expect(untimed.map((b) => [b.knownSlug, b.knownTime, b.knownPosition])).toEqual([
      ["kodungallur", "05:11", "before"],
      ["kodungallur", "19:11", "before"],
    ]);
  });
  it("offers another date and nearby towns", async () => {
    expect((await sampleRepository.alternatives("chalakudy", "kochi", TODAY)).nextDate).toBe(
      "2027-01-03",
    );
    const { nextDate, towns } = await sampleRepository.alternatives(
      "kodungallur",
      "angamaly",
      TODAY,
    );
    expect(nextDate).toBeNull();
    expect(towns.filter((x) => x.side === "to").map((x) => x.slug)).toEqual([
      "ernakulam",
      "aluva",
      "north-paravur",
    ]);
  });
});

describe("routes", () => {
  it("groups sample trips that share the same stops", async () => {
    const routes = await sampleRepository.routes();
    const main = routes.find((r) => r.slug === "sample-route-1");
    expect(main).toMatchObject({ trips: 2, isSample: true });
    for (const { slug } of routes)
      expect((await sampleRepository.route(slug))?.stops.length).toBeGreaterThan(1);
    expect(await sampleRepository.route("nope")).toBeNull();
  });
  it("links every sample bus to a route that exists", async () => {
    for (const bus of await sampleRepository.departuresFrom("kodungallur", TODAY, { limit: 99 }))
      expect(await sampleRepository.route(bus.routeSlug)).not.toBeNull();
  });
  it("marks the passenger's stretch only in the direction of travel", async () => {
    const stops = (await sampleRepository.route("sample-route-1"))?.stops ?? [];
    expect(findJourney(stops, "vellangallur", "thrissur")).toEqual({ board: 2, alight: 4 });
    expect(findJourney(stops, "thrissur", "vellangallur")).toBeNull();
    expect(findJourney(stops, undefined, ["thrissur"])).toBeNull();
  });
});

describe("places", () => {
  it("puts every town inside Kerala, in the right order from north to south", () => {
    const north = (slug: string) => findPlace(places, slug)?.location?.latitude ?? 0;
    for (const { location } of places) {
      expect(location?.latitude).toBeGreaterThan(8.2);
      expect(location?.latitude).toBeLessThan(12.8);
      expect(location?.longitude).toBeGreaterThan(74.8);
      expect(location?.longitude).toBeLessThan(77.5);
    }
    const order = [
      "kasaragod",
      "kannur",
      "kozhikode",
      "guruvayur",
      "thrissur",
      "irinjalakuda",
      "vellangallur",
      "kodungallur",
      "north-paravur",
      "ernakulam",
      "alappuzha",
      "kollam",
      "thiruvananthapuram",
    ];
    expect(order.map(north)).toEqual(order.map(north).toSorted((a, b) => b - a));
  });
  it("has unique slugs and all 18 requested destination cards", () => {
    expect(new Set(places.map((p) => p.slug)).size).toBe(places.length);
    expect(places.filter((p) => p.featured)).toHaveLength(18);
  });
  it.each([
    ["trichur", "thrissur"],
    ["Calicut", "kozhikode"],
    ["ആലു", "aluva"],
    [" paravur ", "north-paravur"],
  ])("finds %s", (text, slug) => expect(searchPlaces(places, text)[0]?.slug).toBe(slug));
  it("returns nothing for an unknown town", () => expect(searchPlaces(places, "zzz")).toEqual([]));
});

describe("journey search validation", () => {
  it.each([
    [{ from: "kodungallur", to: "thrissur", date: "2026-12-30" }, null],
    [{ from: "kodungallur", to: "thrissur" }, null],
    [{ from: "kodungallur" }, "missing_to"],
    [{ to: "thrissur" }, "missing_from"],
    [{ from: "mala", to: "mala" }, "same_place"],
    [{ from: "kodungallur", to: "atlantis" }, "unknown_place"],
    [{ from: "kodungallur", to: "<script>" }, "unknown_place"],
    [{ from: ["mala", "aluva"], to: "thrissur" }, "unknown_place"],
    [{ from: "kodungallur", to: "mala", date: "2026-12-01" }, "past_date"],
    [{ from: "kodungallur", to: "mala", date: "2027-02-31" }, "bad_date"],
  ])("%j gives %s", (params, problem) => {
    expect(parseJourney(params as Record<string, string | string[]>, TODAY, places).problem).toBe(
      problem,
    );
  });
});

describe("languages", () => {
  it("builds and strips language paths", () => {
    expect(localePath("ml", "/")).toBe("/ml");
    expect(localePath("en", "/find")).toBe("/find");
    expect(stripLocale("/ml/find")).toBe("/find");
    expect(stripLocale("/en")).toBe("/");
    expect(stripLocale("/mla")).toBe("/mla");
  });
  it("keeps the same slots in both languages", () => {
    const slots = (value: unknown, path = ""): string[] =>
      typeof value === "string"
        ? [...value.matchAll(/\{\w+\}/g)].map((m) => path + m[0]).sort()
        : Object.entries(value as object).flatMap(([k, v]) => slots(v, `${path}${k}.`));
    expect(slots(ml).sort()).toEqual(slots(en).sort());
    expect(fill("{a} {b}", { a: 1 })).toBe("1 {b}");
  });
});

describe("environment settings", () => {
  const jwt = (role: string) =>
    `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
  const base = { BUS_DATA_SOURCE: "supabase", SUPABASE_URL: "https://example.supabase.co" };
  it("accepts public keys and refuses secret ones", () => {
    for (const key of ["sb_publishable_abc", jwt("anon")])
      expect(envSchema.safeParse({ ...base, SUPABASE_PUBLISHABLE_KEY: key }).success).toBe(true);
    for (const key of ["sb_secret_abc", jwt("service_role")])
      expect(envSchema.safeParse({ ...base, SUPABASE_PUBLISHABLE_KEY: key }).success).toBe(false);
  });
  it("keeps sample data off every live site", () => {
    expect(allowsSampleData({ NODE_ENV: "production" })).toBe(false);
    expect(allowsSampleData({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe(false);
    expect(allowsSampleData({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe(true);
    expect(allowsSampleData({ NODE_ENV: "development" })).toBe(true);
  });
  it("needs both Supabase settings", () => {
    expect(envSchema.safeParse(base).success).toBe(false);
    expect(envSchema.safeParse({}).success).toBe(true);
  });
});

describe("filters and sorting", () => {
  const thrissur = () => sampleRepository.departuresBetween("kodungallur", "thrissur", TODAY);
  const times = (buses: { departureTime: string }[]) => buses.map((b) => b.departureTime);

  it("puts each hour in one part of the day", () => {
    expect(["03:59", "04:00", "12:00", "16:00", "20:00", "00:10"].map(timeOfDay)).toEqual([
      "night",
      "morning",
      "afternoon",
      "evening",
      "night",
      "night",
    ]);
  });
  it("matches any choice in a group and every group together", async () => {
    const buses = await thrissur();
    const pick = (f: object) => times(applyFilters(buses, { ...NO_FILTERS, ...f })).sort();
    expect(pick({})).toHaveLength(buses.length);
    expect(pick({ operator: ["ksrtc"] })).toEqual(["02:22"]);
    expect(pick({ time: ["morning", "night"] })).toEqual(["02:22", "05:11", "11:11"]);
    expect(pick({ operator: ["private"], type: ["limited_stop"] })).toEqual(["11:11"]);
    expect(pick({ operator: ["ksrtc"], ac: ["non_ac"] })).toEqual([]);
  });
  it("leaves out buses with an unknown type and says how many", async () => {
    const buses = await thrissur();
    const filters = { ...NO_FILTERS, type: ["ordinary"] };
    expect(times(applyFilters(buses, filters))).not.toContain("14:44");
    expect(hiddenAsUnknown(buses, filters)).toBe(1);
    expect(hiddenAsUnknown(buses, NO_FILTERS)).toBe(0);
    expect(hiddenAsUnknown(buses, { ...filters, time: ["night"] })).toBe(0);
  });
  it("sorts, with unknown journey times last", async () => {
    const buses = await thrissur();
    expect(times(sortDepartures(buses, "earliest"))).toEqual([
      "02:22",
      "05:11",
      "11:11",
      "14:44",
      "19:11",
    ]);
    expect(times(sortDepartures(buses, "latest"))[0]).toBe("19:11");
    expect(times(sortDepartures(buses, "shortest"))).toEqual([
      "02:22",
      "11:11",
      "05:11",
      "14:44",
      "19:11",
    ]);
  });
  it("reads and writes the address, ignoring made-up values", () => {
    const parsed = parseFilters({
      operator: "ksrtc,spaceship",
      type: ["ordinary"],
      sort: "cheapest",
      time: "night",
    });
    expect(parsed).toEqual({ ...NO_FILTERS, operator: ["ksrtc"], time: ["night"] });
    const query = writeFilters(new URLSearchParams("from=a&to=b&ac=ac&sort=latest"), parsed);
    expect(query.toString()).toBe("from=a&to=b&operator=ksrtc&time=night");
    expect(parseFilters(Object.fromEntries(query))).toEqual(parsed);
  });
});
