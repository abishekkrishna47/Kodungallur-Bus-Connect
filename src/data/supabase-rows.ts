import { z } from "zod";
import {
  BUS_CATEGORIES,
  VERIFICATION_METHODS,
  VERIFICATION_STATUSES,
  type Alternatives,
  type Announcement,
  type Departure,
  type FrequentService,
  type Location,
  type Place,
  type RouteDetails,
  type RouteSummary,
  type UntimedDeparture,
} from "@/domain/types";

/** Checks rows from the database and turns them into the app's own types. */

const clock = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/)
  .transform((time) => time.slice(0, 5));
const date = z
  .union([z.string(), z.date().transform((d) => d.toISOString())])
  .transform((d) => d.slice(0, 10));

const departureRow = z.object({
  id: z.string(),
  from_slug: z.string(),
  to_slug: z.string(),
  via_slugs: z.array(z.string()),
  departure_time: clock,
  arrival_time: clock.nullable(),
  operator_name: z.string(),
  operator_type: z.enum(["ksrtc", "private"]),
  category: z.enum(BUS_CATEGORIES).nullable(),
  air_conditioned: z.boolean().nullable(),
  status: z.enum(VERIFICATION_STATUSES),
  last_verified_on: date.nullable(),
  source_name: z.string(),
  days_known: z.boolean(),
  duration_minutes: z.number().nullable(),
  arrives_days_later: z.number().nullable(),
  route_from_slug: z.string(),
  route_to_slug: z.string(),
  board_stop_en: z.string(),
  board_stop_ml: z.string().nullable(),
  alight_stop_en: z.string(),
  alight_stop_ml: z.string().nullable(),
  bus_number: z.string().nullable(),
  fare_rupees: z.coerce.number().nullable(),
  verification_method: z.enum(VERIFICATION_METHODS).nullable(),
  route_slug: z.string(),
});

export function toDeparture(row: unknown): Departure {
  const r = departureRow.parse(row);
  return {
    id: r.id,
    fromSlug: r.from_slug,
    toSlug: r.to_slug,
    viaSlugs: r.via_slugs,
    departureTime: r.departure_time,
    arrivalTime: r.arrival_time,
    operatorName: r.operator_name,
    operatorType: r.operator_type,
    category: r.category,
    airConditioned: r.air_conditioned,
    daysKnown: r.days_known,
    status: r.status,
    lastVerifiedOn: r.last_verified_on,
    sourceName: r.source_name,
    arrivesDaysLater: r.arrives_days_later ?? 0,
    durationMinutes: r.duration_minutes,
    routeFromSlug: r.route_from_slug,
    routeToSlug: r.route_to_slug,
    boardAt: { en: r.board_stop_en, ml: r.board_stop_ml ?? r.board_stop_en },
    alightAt: { en: r.alight_stop_en, ml: r.alight_stop_ml ?? r.alight_stop_en },
    busNumber: r.bus_number,
    fareRupees: r.fare_rupees,
    verificationMethod: r.verification_method,
    routeSlug: r.route_slug,
    isSample: false,
  };
}

function toLocation(row: { latitude: number | null; longitude: number | null }): Location | null {
  return row.latitude === null || row.longitude === null
    ? null
    : { latitude: row.latitude, longitude: row.longitude };
}

const placeRow = z.object({
  slug: z.string(),
  name_en: z.string(),
  name_ml: z.string(),
  district_en: z.string(),
  district_ml: z.string(),
  aliases: z.array(z.string()),
  featured: z.enum(["nearby", "further"]).nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
});

export function toPlace(row: unknown): Place {
  const r = placeRow.parse(row);
  return {
    slug: r.slug,
    name: { en: r.name_en, ml: r.name_ml },
    district: { en: r.district_en, ml: r.district_ml },
    aliases: r.aliases,
    featured: r.featured ?? undefined,
    location: toLocation(r),
  };
}

const announcementRow = z.object({
  id: z.string(),
  title_en: z.string(),
  title_ml: z.string().nullable(),
  body_en: z.string(),
  body_ml: z.string().nullable(),
  starts_at: z.string(),
});

const keralaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

export function toAnnouncement(row: unknown): Announcement {
  const r = announcementRow.parse(row);
  return {
    id: r.id,
    title: { en: r.title_en, ml: r.title_ml ?? r.title_en },
    body: { en: r.body_en, ml: r.body_ml ?? r.body_en },
    publishedOn: keralaDate.format(new Date(r.starts_at)),
    isSample: false,
  };
}

const untimedRow = z.object({
  id: z.string(),
  operator_name: z.string(),
  operator_type: z.enum(["ksrtc", "private"]),
  category: z.enum(BUS_CATEGORIES).nullable(),
  status: z.enum(VERIFICATION_STATUSES),
  source_name: z.string(),
  days_known: z.boolean(),
  route_from_slug: z.string(),
  route_to_slug: z.string(),
  known_slug: z.string(),
  known_time: clock,
  known_position: z.enum(["before", "here", "after"]),
});

export function toUntimedDeparture(row: unknown): UntimedDeparture {
  const r = untimedRow.parse(row);
  return {
    id: r.id,
    operatorName: r.operator_name,
    operatorType: r.operator_type,
    category: r.category,
    status: r.status,
    sourceName: r.source_name,
    daysKnown: r.days_known,
    routeFromSlug: r.route_from_slug,
    routeToSlug: r.route_to_slug,
    knownSlug: r.known_slug,
    knownTime: r.known_time,
    knownPosition: r.known_position,
    isSample: false,
  };
}

const nearbyTownRows = z.array(
  z.object({ side: z.enum(["from", "to"]), slug: z.string(), buses: z.number() }),
);

export function toAlternatives(nextDate: unknown, towns: unknown): Alternatives {
  return { nextDate: date.nullable().parse(nextDate), towns: nearbyTownRows.parse(towns) };
}

const routeSummaryRow = z.object({
  slug: z.string(),
  stop_slugs: z.array(z.string()),
  trips: z.number(),
  operator_types: z.array(z.enum(["ksrtc", "private"])),
});

export function toRouteSummary(row: unknown): RouteSummary {
  const r = routeSummaryRow.parse(row);
  return {
    slug: r.slug,
    stopSlugs: r.stop_slugs,
    trips: r.trips,
    operatorTypes: r.operator_types,
    isSample: false,
  };
}

const routeDetails = z.object({
  slug: z.string(),
  return_slug: z.string().nullable(),
  stops: z.array(
    z.object({
      sequence: z.number(),
      place: z.string(),
      name_en: z.string(),
      name_ml: z.string().nullable(),
      stop_type: z.string(),
      latitude: z.number().nullable(),
      longitude: z.number().nullable(),
      is_exact: z.boolean(),
    }),
  ),
  trips: z.array(
    z.object({
      id: z.string(),
      operator_name: z.string(),
      category: z.enum(BUS_CATEGORIES).nullable(),
      air_conditioned: z.boolean().nullable(),
      status: z.enum(VERIFICATION_STATUSES),
      last_verified_on: date.nullable(),
      source_name: z.string(),
      bus_number: z.string().nullable(),
      days: z
        .object({
          weekdays: z.array(z.number()),
          holidays: z.boolean().nullable(),
          has_exceptions: z.boolean(),
        })
        .nullable(),
      times: z.array(
        z.object({ sequence: z.number(), arrival: clock.nullable(), departure: clock.nullable() }),
      ),
    }),
  ),
});

export function toRouteDetails(value: unknown): RouteDetails | null {
  const r = routeDetails.nullable().parse(value);
  return (
    r && {
      slug: r.slug,
      returnSlug: r.return_slug,
      stops: r.stops.map((stop) => ({
        sequence: stop.sequence,
        placeSlug: stop.place,
        name: { en: stop.name_en, ml: stop.name_ml ?? stop.name_en },
        isBusStand: stop.stop_type !== "roadside",
        location: toLocation(stop),
        isExact: stop.is_exact,
      })),
      trips: r.trips.map((trip) => ({
        id: trip.id,
        operatorName: trip.operator_name,
        category: trip.category,
        airConditioned: trip.air_conditioned,
        status: trip.status,
        lastVerifiedOn: trip.last_verified_on,
        sourceName: trip.source_name,
        busNumber: trip.bus_number,
        days: trip.days && {
          weekdays: trip.days.weekdays,
          holidays: trip.days.holidays,
          hasExceptions: trip.days.has_exceptions,
        },
        times: trip.times,
        isSample: false,
      })),
    }
  );
}

const frequentRow = z.object({
  id: z.string(),
  operator_name: z.string().nullable(),
  via_slugs: z.array(z.string()),
  route_from_slug: z.string(),
  route_to_slug: z.string(),
  first_time: clock,
  last_time: clock,
  min_minutes: z.number(),
  max_minutes: z.number(),
  status: z.enum(VERIFICATION_STATUSES),
  source_name: z.string(),
});

export function toFrequentService(row: unknown): FrequentService {
  const r = frequentRow.parse(row);
  return {
    id: r.id,
    operatorName: r.operator_name,
    viaSlugs: r.via_slugs,
    routeFromSlug: r.route_from_slug,
    routeToSlug: r.route_to_slug,
    firstTime: r.first_time,
    lastTime: r.last_time,
    minMinutes: r.min_minutes,
    maxMinutes: r.max_minutes,
    status: r.status,
    sourceName: r.source_name,
    isSample: false,
  };
}
