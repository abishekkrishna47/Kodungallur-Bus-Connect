import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { BusRepository } from "./repository";
import {
  toAlternatives,
  toAnnouncement,
  toDeparture,
  toFrequentService,
  toPlace,
  toRouteDetails,
  toRouteSummary,
  toUntimedDeparture,
} from "./supabase-rows";

/** Reads published information with the public key, so Row Level Security always applies. */
export function createSupabaseRepository(url: string, publishableKey: string): BusRepository {
  const client = createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) }),
    },
  });

  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`Database function ${name} failed: ${error.message}`);
    return data;
  }
  const rows = async (name: string, args: Record<string, unknown>) =>
    (await call(name, args)) as unknown[];

  return {
    kind: "supabase",
    async places() {
      const { data, error } = await client
        .from("cities")
        .select(
          "slug, name_en, name_ml, district_en, district_ml, aliases, featured, latitude, longitude",
        )
        .order("sort_order")
        .order("name_en");
      if (error) throw new Error(`Could not read towns: ${error.message}`);
      return data.map(toPlace);
    },
    departuresFrom: async (from, date, { after, limit }) =>
      (
        await rows("find_departures", {
          p_from: from,
          p_date: date,
          p_after: after ?? null,
          p_limit: limit,
        })
      ).map(toDeparture),
    departuresBetween: async (from, to, date) =>
      (await rows("find_departures", { p_from: from, p_to: to, p_date: date })).map(toDeparture),
    frequentBetween: async (from, to) =>
      (await rows("find_frequent_services", { p_from: from, p_to: to })).map(toFrequentService),
    untimedBetween: async (from, to, date) =>
      (await rows("find_untimed_departures", { p_from: from, p_to: to, p_date: date })).map(
        toUntimedDeparture,
      ),
    async alternatives(from, to, date) {
      const journey = { p_from: from, p_to: to, p_date: date };
      const [nextDate, towns] = await Promise.all([
        call("next_date_with_bus", journey),
        call("nearby_towns_with_buses", journey),
      ]);
      return toAlternatives(nextDate, towns);
    },
    recentlyVerified: async (limit) =>
      (await rows("recently_verified", { p_limit: limit })).map(toDeparture),
    routes: async () => (await rows("list_routes", {})).map(toRouteSummary),
    route: async (slug) => toRouteDetails(await call("get_route", { p_slug: slug })),
    async announcements() {
      const { data, error } = await client
        .from("announcements")
        .select("id, title_en, title_ml, body_en, body_ml, starts_at")
        .order("starts_at", { ascending: false })
        .limit(5);
      if (error) throw new Error(`Could not read announcements: ${error.message}`);
      return data.map(toAnnouncement);
    },
  };
}
