import { newestVerified } from "@/domain/departures";
import { nextDate, toMinutes } from "@/domain/time";
import type {
  Announcement,
  Departure,
  Place,
  RouteDetails,
  RouteTrip,
  UntimedDeparture,
} from "@/domain/types";
import { findPlace, places } from "./places";
import type { BusRepository } from "./repository";

/**
 * SAMPLE DATA. Every time, operator and date below is invented to test the screens.
 * Do not copy it into the production database.
 */
interface SampleTrip extends Omit<Partial<Departure>, "id"> {
  id: number;
  /** Towns in order. A null time means that we pretend not to know it. */
  stops: [slug: string, time: string | null][];
  /** 1 Monday to 7 Sunday. Every day when left out. */
  days?: number[];
}

const ksrtc = {
  operatorType: "ksrtc",
  operatorName: "Sample KSRTC service",
  category: "super_fast",
} as const;

const trips: SampleTrip[] = [
  {
    id: 1,
    stops: [
      ["kodungallur", "05:11"],
      ["vellangallur", null],
      ["irinjalakuda", "05:44"],
      ["thrissur", "06:41"],
    ],
    status: "operator_verified",
    lastVerifiedOn: "2026-12-20",
    verificationMethod: "operator_confirmation",
    busNumber: "SAMPLE-1",
    fareRupees: 1,
  },
  {
    id: 2,
    stops: [
      ["kodungallur", "06:22"],
      ["north-paravur", null],
      ["ernakulam", null],
    ],
    category: "limited_stop",
    operatorName: "Sample Operator B",
  },
  {
    id: 3,
    stops: [
      ["ernakulam", "05:55"],
      ["north-paravur", "06:44"],
      ["kodungallur", "07:33"],
      ["guruvayur", "09:22"],
    ],
    ...ksrtc,
    category: "fast_passenger",
    status: "independently_corroborated",
    lastVerifiedOn: "2026-12-14",
    verificationMethod: "independent_sources",
  },
  {
    id: 4,
    stops: [
      ["kodungallur", "09:44"],
      ["north-paravur", null],
      ["aluva", null],
    ],
    status: "conflicting",
  },
  {
    id: 5,
    stops: [
      ["kodungallur", "11:11"],
      ["irinjalakuda", "11:44"],
      ["thrissur", "12:31"],
    ],
    category: "limited_stop",
  },
  {
    id: 6,
    stops: [
      ["kodungallur", "13:22"],
      ["mala", null],
      ["chalakudy", null],
    ],
    status: "physically_verified",
    lastVerifiedOn: "2026-12-18",
    verificationMethod: "timetable_board",
    operatorName: "Sample Operator C",
  },
  {
    id: 7,
    stops: [
      ["kodungallur", "15:33"],
      ["north-paravur", null],
      ["ernakulam", "16:53"],
    ],
  },
  {
    id: 8,
    stops: [
      ["kodungallur", "17:44"],
      ["thiruvananthapuram", null],
    ],
    ...ksrtc,
    airConditioned: true,
  },
  {
    id: 9,
    stops: [
      ["kodungallur", "19:11"],
      ["vellangallur", null],
      ["irinjalakuda", null],
      ["thrissur", null],
    ],
  },
  {
    id: 10,
    stops: [
      ["kodungallur", "21:22"],
      ["kozhikode", null],
    ],
    ...ksrtc,
  },
  {
    id: 11,
    stops: [
      ["kodungallur", "22:33"],
      ["mala", null],
    ],
    status: "discontinued",
  },
  {
    id: 12,
    stops: [
      ["thiruvananthapuram", null],
      ["kodungallur", "02:22"],
      ["thrissur", "03:22"],
      ["kozhikode", null],
    ],
    ...ksrtc,
    airConditioned: true,
  },
  {
    id: 13,
    stops: [
      ["kodungallur", "14:44"],
      ["thrissur", null],
    ],
    category: null,
    airConditioned: null,
    daysKnown: false,
  },
  {
    id: 14,
    stops: [
      ["mala", "08:08"],
      ["irinjalakuda", "08:44"],
      ["thrissur", "09:33"],
    ],
  },
  {
    id: 15,
    stops: [
      ["thrissur", "16:16"],
      ["irinjalakuda", "17:07"],
      ["vellangallur", "17:22"],
      ["kodungallur", "17:44"],
    ],
  },
  {
    id: 16,
    stops: [
      ["chalakudy", "10:10"],
      ["angamaly", null],
      ["aluva", null],
      ["kochi", "12:12"],
    ],
    days: [7],
  },
];

function toMinutesBetween(from: string, to: string): number {
  return toMinutes(to) - toMinutes(from);
}

const unknownStop = { en: "Sample stop", ml: "മാതൃകാ സ്റ്റോപ്പ്" };

const routeKey = (trip: SampleTrip) => trip.stops.map(([slug]) => slug).join(">");
const liveTrips = trips.filter((trip) => trip.status !== "discontinued");
/** Trips with the same stops share a route, named after the first of them. */
function routeSlugOf(trip: SampleTrip): string {
  return `sample-route-${(liveTrips.find((t) => routeKey(t) === routeKey(trip)) ?? trip).id}`;
}

function sampleRoute(slug: string): RouteDetails | null {
  const onRoute = liveTrips
    .filter((trip) => routeSlugOf(trip) === slug)
    .toSorted((a, b) => firstTime(a).localeCompare(firstTime(b)));
  const [first] = onRoute;
  if (!first) return null;
  const backwards = [...first.stops]
    .reverse()
    .map(([stop]) => stop)
    .join(">");
  const back = liveTrips.find((trip) => routeKey(trip) === backwards);
  return {
    slug,
    returnSlug: back ? routeSlugOf(back) : null,
    stops: first.stops.map(([placeSlug], index) => ({
      sequence: index + 1,
      placeSlug,
      name: unknownStop,
      isBusStand: index === 0,
      location: findPlace(places, placeSlug)?.location ?? null,
      isExact: false,
    })),
    trips: onRoute.map((trip): RouteTrip => ({
      id: `sample-${trip.id}`,
      operatorName: trip.operatorName ?? "Sample Operator A",
      category: trip.category === undefined ? "ordinary" : trip.category,
      airConditioned: trip.airConditioned ?? null,
      status: trip.status ?? "unverified",
      lastVerifiedOn: trip.lastVerifiedOn ?? null,
      sourceName: "Sample record, no real source",
      busNumber: trip.busNumber ?? null,
      days:
        trip.daysKnown === false
          ? null
          : {
              weekdays: trip.days ?? [1, 2, 3, 4, 5, 6, 7],
              holidays: null,
              hasExceptions: false,
            },
      times: trip.stops.flatMap(([, time], index) =>
        time ? [{ sequence: index + 1, arrival: null, departure: time }] : [],
      ),
      isSample: true,
    })),
  };
}

function firstTime(trip: SampleTrip): string {
  return trip.stops.find(([, time]) => time)?.[1] ?? "";
}

/** One trip between two of its stops, or null if it does not go that way at a known time. */
function ride(trip: SampleTrip, from: string, to?: string): Departure | null {
  const { id, stops, days, ...extra } = trip;
  void days;
  const start = stops.findIndex(([slug]) => slug === from);
  const end = to ? stops.findIndex(([slug]) => slug === to) : stops.length - 1;
  const [departure, arrival] = [stops[start]?.[1], stops[end]?.[1]];
  if (start < 0 || end <= start || !departure) return null;
  const wholeRoute = start === 0 && end === stops.length - 1;
  return {
    category: "ordinary",
    airConditioned: false,
    daysKnown: true,
    operatorName: "Sample Operator A",
    operatorType: "private",
    status: "unverified",
    lastVerifiedOn: null,
    verificationMethod: null,
    busNumber: null,
    ...extra,
    id: `sample-${id}`,
    fromSlug: from,
    toSlug: stops[end]?.[0] ?? "",
    viaSlugs: stops.slice(start + 1, end).map(([slug]) => slug),
    departureTime: departure,
    arrivalTime: arrival ?? null,
    arrivesDaysLater: 0,
    durationMinutes: arrival ? toMinutesBetween(departure, arrival) : null,
    routeFromSlug: stops[0]?.[0] ?? "",
    routeToSlug: stops.at(-1)?.[0] ?? "",
    routeSlug: routeSlugOf(trip),
    boardAt: unknownStop,
    alightAt: unknownStop,
    fareRupees: wholeRoute ? (extra.fareRupees ?? null) : null,
    sourceName: "Sample record, no real source",
    isSample: true,
  };
}

function runsOn(trip: SampleTrip, date: string): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  return trip.status !== "discontinued" && (trip.days?.includes(weekday) ?? true);
}

function between(from: string, to: string | undefined, date: string): Departure[] {
  return trips
    .filter((trip) => runsOn(trip, date))
    .map((trip) => ride(trip, from, to))
    .filter((bus) => bus !== null)
    .toSorted((a, b) => a.departureTime.localeCompare(b.departureTime));
}

function untimed(from: string, to: string, date: string): UntimedDeparture[] {
  return trips.flatMap((trip) => {
    const start = trip.stops.findIndex(([slug]) => slug === from);
    const end = trip.stops.findIndex(([slug]) => slug === to);
    if (!runsOn(trip, date) || start < 0 || end <= start || trip.stops[start]?.[1]) return [];
    const before = trip.stops.slice(0, start).findLast(([, time]) => time);
    const known = before ?? trip.stops.slice(start).find(([, time]) => time);
    if (!known?.[1]) return [];
    return [
      {
        id: `sample-${trip.id}`,
        operatorName: trip.operatorName ?? "Sample Operator A",
        operatorType: trip.operatorType ?? "private",
        category: trip.category ?? null,
        status: trip.status ?? "unverified",
        sourceName: "Sample record, no real source",
        daysKnown: true,
        routeFromSlug: trip.stops[0]?.[0] ?? "",
        routeToSlug: trip.stops.at(-1)?.[0] ?? "",
        knownSlug: known[0],
        knownTime: known[1],
        knownPosition: before ? ("before" as const) : ("after" as const),
        isSample: true,
      },
    ];
  });
}

function nearbyTowns(from: string, to: string, date: string) {
  const near = (slug: string): Place[] => {
    const district = findPlace(places, slug)?.district.en;
    return places.filter((p) => p.district.en === district && p.slug !== from && p.slug !== to);
  };
  return [
    ...near(to).map(({ slug }) => ({
      side: "to" as const,
      slug,
      buses: between(from, slug, date).length,
    })),
    ...near(from).map(({ slug }) => ({
      side: "from" as const,
      slug,
      buses: between(slug, to, date).length,
    })),
  ].filter(({ buses }) => buses > 0);
}

function nextDateWithBus(from: string, to: string, date: string): string | null {
  let day = date;
  for (let n = 0; n < 14; n++) {
    day = nextDate(day);
    if (between(from, to, day).length > 0) return day;
  }
  return null;
}

const announcements: Announcement[] = [
  {
    id: "sample-announcement",
    title: { en: "Sample announcement", ml: "മാതൃകാ അറിയിപ്പ്" },
    body: {
      en: "This is where a road closure or service change would appear.",
      ml: "റോഡ് അടയ്ക്കലോ സർവീസ് മാറ്റമോ ഉണ്ടെങ്കിൽ ഇവിടെ കാണാം.",
    },
    publishedOn: "2026-12-21",
    isSample: true,
  },
];

export const sampleRepository: BusRepository = {
  kind: "sample",
  places: async () => places,
  departuresFrom: async (from, date, { after = "00:00", limit }) =>
    between(from, undefined, date)
      .filter((bus) => bus.departureTime >= after)
      .slice(0, limit),
  departuresBetween: async (from, to, date) => between(from, to, date),
  frequentBetween: async (from, to) =>
    from === "kodungallur" && to === "irinjalakuda"
      ? [
          {
            id: "sample-frequent",
            operatorName: null,
            viaSlugs: ["vellangallur"],
            routeFromSlug: "kodungallur",
            routeToSlug: "irinjalakuda",
            firstTime: "06:06",
            lastTime: "18:18",
            minMinutes: 11,
            maxMinutes: 22,
            status: "unverified",
            sourceName: "Sample record, no real source",
            isSample: true,
          },
        ]
      : [],
  untimedBetween: async (from, to, date) => untimed(from, to, date),
  alternatives: async (from, to, date) => ({
    nextDate: nextDateWithBus(from, to, date),
    towns: nearbyTowns(from, to, date),
  }),
  recentlyVerified: async (limit) =>
    newestVerified(
      trips.map((trip) => ride(trip, trip.stops[0]?.[0] ?? "")).filter((bus) => bus !== null),
      limit,
    ),
  routes: async () =>
    [...new Set(liveTrips.map(routeSlugOf))].flatMap((slug) => {
      const route = sampleRoute(slug);
      if (!route) return [];
      const types = liveTrips
        .filter((trip) => routeSlugOf(trip) === slug)
        .map((trip) => trip.operatorType ?? "private");
      return [
        {
          slug,
          stopSlugs: route.stops.map((stop) => stop.placeSlug),
          trips: route.trips.length,
          operatorTypes: [...new Set(types)],
          isSample: true,
        },
      ];
    }),
  route: async (slug) => sampleRoute(slug),
  announcements: async () => announcements,
};
