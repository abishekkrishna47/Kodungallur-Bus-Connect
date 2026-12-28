import { z } from "zod";
import { findPlace } from "@/data/places";
import { isIsoDate } from "./time";
import type { Place } from "./types";

export type JourneyProblem =
  "missing_from" | "missing_to" | "unknown_place" | "same_place" | "bad_date" | "past_date";

export interface JourneyQuery {
  from: Place | null;
  to: Place | null;
  date: string;
  problem: JourneyProblem | null;
}

const slug = z
  .string()
  .max(60)
  .regex(/^[a-z0-9-]*$/)
  .catch("invalid");
const paramsSchema = z.object({
  from: slug.default(""),
  to: slug.default(""),
  date: z.string().max(10).catch("invalid").default(""),
});

/** Validates search parameters on the server. The browser's own checks are never trusted. */
export function parseJourney(
  params: Record<string, string | string[] | undefined>,
  today: string,
  places: Place[],
): JourneyQuery {
  const raw = paramsSchema.parse(params);
  const from = findPlace(places, raw.from);
  const to = findPlace(places, raw.to);
  const dateIsReal = isIsoDate(raw.date);

  let problem: JourneyProblem | null = null;
  if ((raw.from && !from) || (raw.to && !to)) problem = "unknown_place";
  else if (!from) problem = "missing_from";
  else if (!to) problem = "missing_to";
  else if (from.slug === to.slug) problem = "same_place";
  else if (raw.date && !dateIsReal) problem = "bad_date";
  else if (raw.date && raw.date < today) problem = "past_date";

  return { from, to, date: dateIsReal && raw.date >= today ? raw.date : today, problem };
}
