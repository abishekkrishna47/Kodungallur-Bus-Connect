import type {
  Alternatives,
  Announcement,
  Departure,
  FrequentService,
  Place,
  RouteDetails,
  RouteSummary,
  UntimedDeparture,
} from "@/domain/types";
import { places } from "./places";

/**
 * The only way pages read bus information. Each data source implements this interface, so a new
 * source never changes the pages. Dates are the day the passenger boards, in Kerala.
 */
export interface BusRepository {
  kind: "none" | "sample" | "supabase";
  places(): Promise<Place[]>;
  /** The next few departures from a town, starting at `after` ("HH:MM") when given. */
  departuresFrom(
    placeSlug: string,
    date: string,
    options: { after?: string; limit: number },
  ): Promise<Departure[]>;
  departuresBetween(fromSlug: string, toSlug: string, date: string): Promise<Departure[]>;
  frequentBetween(fromSlug: string, toSlug: string): Promise<FrequentService[]>;
  untimedBetween(fromSlug: string, toSlug: string, date: string): Promise<UntimedDeparture[]>;
  alternatives(fromSlug: string, toSlug: string, date: string): Promise<Alternatives>;
  recentlyVerified(limit: number): Promise<Departure[]>;
  routes(): Promise<RouteSummary[]>;
  /** Null when the route does not exist or has nothing published. */
  route(slug: string): Promise<RouteDetails | null>;
  announcements(): Promise<Announcement[]>;
}

/** Used when no database is connected. It never invents anything. */
export const emptyRepository: BusRepository = {
  kind: "none",
  places: async () => places,
  departuresFrom: async () => [],
  departuresBetween: async () => [],
  frequentBetween: async () => [],
  untimedBetween: async () => [],
  alternatives: async () => ({ nextDate: null, towns: [] }),
  recentlyVerified: async () => [],
  routes: async () => [],
  route: async () => null,
  announcements: async () => [],
};
