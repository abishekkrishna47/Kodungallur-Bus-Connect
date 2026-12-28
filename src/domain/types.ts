/** Core vocabulary shared by every layer. No framework or database imports here. */

export const VERIFICATION_STATUSES = [
  "operator_verified",
  "physically_verified",
  "independently_corroborated",
  "unverified",
  "conflicting",
  "discontinued",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const BUS_CATEGORIES = [
  "ordinary",
  "limited_stop",
  "fast_passenger",
  "super_fast",
  "express",
] as const;
export type BusCategory = (typeof BUS_CATEGORIES)[number];

export const VERIFICATION_METHODS = [
  "operator_confirmation",
  "site_visit",
  "timetable_board",
  "independent_sources",
  "administrator_review",
] as const;
export type VerificationMethod = (typeof VERIFICATION_METHODS)[number];

export type OperatorType = "ksrtc" | "private";

export interface LocalizedText {
  en: string;
  ml: string;
}

export interface Location {
  latitude: number;
  longitude: number;
}

export interface Place {
  slug: string;
  name: LocalizedText;
  district: LocalizedText;
  /** Older or alternative spellings that passengers may type. */
  aliases: string[];
  /** Featured on the homepage, and in which group. */
  featured?: "nearby" | "further";
  /** Town centre, for maps. */
  location: Location | null;
}

/** One scheduled departure from a place. Never holds live or GPS-estimated times. */
export interface Departure {
  id: string;
  fromSlug: string;
  toSlug: string;
  viaSlugs: string[];
  /** Scheduled time at the boarding stop, "HH:MM", Asia/Kolkata. */
  departureTime: string;
  /** Null when no reliable source gives one. */
  arrivalTime: string | null;
  /** Midnights crossed before arriving. */
  arrivesDaysLater: number;
  durationMinutes: number | null;
  /** Where the bus itself starts and ends, which can be beyond this journey. */
  routeFromSlug: string;
  routeToSlug: string;
  /** Address of the route page. */
  routeSlug: string;
  boardAt: LocalizedText | null;
  alightAt: LocalizedText | null;
  busNumber: string | null;
  fareRupees: number | null;
  verificationMethod: VerificationMethod | null;
  operatorName: string;
  operatorType: OperatorType;
  /** Null when not known. */
  category: BusCategory | null;
  /** Null when not known. */
  airConditioned: boolean | null;
  /** False when nobody has confirmed which days it runs. */
  daysKnown: boolean;
  status: VerificationStatus;
  /** ISO date, or null if nobody has verified it. */
  lastVerifiedOn: string | null;
  sourceName: string;
  /** True only for invented records used to test the interface. */
  isSample: boolean;
}

/** A bus that makes the journey, but with no recorded time where the passenger boards. */
export interface UntimedDeparture {
  id: string;
  operatorName: string;
  operatorType: OperatorType;
  category: BusCategory | null;
  status: VerificationStatus;
  sourceName: string;
  daysKnown: boolean;
  routeFromSlug: string;
  routeToSlug: string;
  /** The nearest stop with a known time. Never shown as the boarding time. */
  knownSlug: string;
  knownTime: string;
  /** Where that stop is compared with the boarding town. "here": an arrival time only. */
  knownPosition: "before" | "here" | "after";
  isSample: boolean;
}

export interface RouteSummary {
  slug: string;
  /** Towns in order, first to last. */
  stopSlugs: string[];
  trips: number;
  operatorTypes: OperatorType[];
  isSample: boolean;
}

export interface RouteStop {
  sequence: number;
  placeSlug: string;
  name: LocalizedText;
  isBusStand: boolean;
  location: Location | null;
  /** False when the map can only show the town, not the stop itself. */
  isExact: boolean;
}

export interface RouteTrip {
  id: string;
  operatorName: string;
  category: BusCategory | null;
  airConditioned: boolean | null;
  status: VerificationStatus;
  lastVerifiedOn: string | null;
  sourceName: string;
  busNumber: string | null;
  /** Null when the running days are not known. Weekdays are 1 Monday to 7 Sunday. */
  days: { weekdays: number[]; holidays: boolean | null; hasExceptions: boolean } | null;
  /** By stop sequence. A stop that is missing has no known time. */
  times: { sequence: number; arrival: string | null; departure: string | null }[];
  isSample: boolean;
}

export interface RouteDetails {
  slug: string;
  returnSlug: string | null;
  stops: RouteStop[];
  trips: RouteTrip[];
}

/** "A bus every 15 to 20 minutes": known as an interval, with no time for each bus. */
export interface FrequentService {
  id: string;
  operatorName: string | null;
  viaSlugs: string[];
  /** The times below apply where the route starts, which may not be where the passenger boards. */
  routeFromSlug: string;
  routeToSlug: string;
  firstTime: string;
  lastTime: string;
  minMinutes: number;
  maxMinutes: number;
  status: VerificationStatus;
  sourceName: string;
  isSample: boolean;
}

/** What to offer when no bus is listed for a journey on a date. */
export interface Alternatives {
  nextDate: string | null;
  /** Nearby towns with a bus that day. "to" replaces the destination, "from" the start. */
  towns: { side: "from" | "to"; slug: string; buses: number }[];
}

export interface Announcement {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
  publishedOn: string;
  isSample: boolean;
}
