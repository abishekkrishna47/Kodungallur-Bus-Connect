import type { RouteStop } from "./types";

/** The passenger's own stretch of a route, or null if the route does not go that way. */
export function findJourney(
  stops: RouteStop[],
  from: unknown,
  to: unknown,
): { board: number; alight: number } | null {
  const start = stops.find((stop) => stop.placeSlug === from);
  if (!start) return null;
  const end = stops.find((stop) => stop.placeSlug === to && stop.sequence > start.sequence);
  return end ? { board: start.sequence, alight: end.sequence } : null;
}
