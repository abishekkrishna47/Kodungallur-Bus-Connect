import { toMinutes } from "./time";
import type { Departure, VerificationStatus } from "./types";

export interface UpcomingDeparture extends Departure {
  leavesTomorrow: boolean;
}

/** Today's remaining departures, then tomorrow's, soonest first. */
export function nextDepartures(
  today: Departure[],
  tomorrow: Departure[],
  nowMinutes: number,
  limit: number,
): UpcomingDeparture[] {
  const byTime = (a: Departure, b: Departure) => a.departureTime.localeCompare(b.departureTime);
  const running = (bus: Departure) => bus.status !== "discontinued";
  return [
    ...today
      .filter((bus) => running(bus) && toMinutes(bus.departureTime) >= nowMinutes)
      .toSorted(byTime)
      .map((bus) => ({ ...bus, leavesTomorrow: false })),
    ...tomorrow
      .filter(running)
      .toSorted(byTime)
      .map((bus) => ({ ...bus, leavesTomorrow: true })),
  ].slice(0, limit);
}

const VERIFIED: VerificationStatus[] = [
  "operator_verified",
  "physically_verified",
  "independently_corroborated",
];

/** Newest verification first. Records nobody has verified never appear. */
export function newestVerified(all: Departure[], limit: number): Departure[] {
  return all
    .filter((d) => d.lastVerifiedOn !== null && VERIFIED.includes(d.status))
    .toSorted((a, b) => (b.lastVerifiedOn ?? "").localeCompare(a.lastVerifiedOn ?? ""))
    .slice(0, limit);
}
