import Link from "next/link";
import type { Place, RouteStop } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { placeName } from "../schedule/departure-list";

/** The stops as a line, top to bottom in travel order. */
export function StopList({
  stops,
  board,
  alight,
  places,
  locale,
  t,
}: {
  stops: RouteStop[];
  /** Sequence numbers of the passenger's own stops, when they came from a search. */
  board?: number;
  alight?: number;
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const hasJourney = board !== undefined && alight !== undefined;
  const isOn = (sequence: number) => !hasJourney || (sequence >= board && sequence <= alight);
  return (
    <ol>
      {stops.map((stop, index) => {
        const town = placeName(places, stop.placeSlug, locale);
        const stopName = stop.name[locale];
        const on = isOn(stop.sequence);
        const next = stops[index + 1];
        return (
          <li key={stop.sequence} className="relative flex gap-4 pb-6 last:pb-0">
            {next && (
              <span
                aria-hidden="true"
                className={`absolute top-4 bottom-0 left-[0.5625rem] h-full w-0.5 ${on && isOn(next.sequence) ? "bg-board" : "bg-line"}`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative mt-1.5 size-5 shrink-0 rounded-full border-[3px] ${on ? "border-board" : "border-slate/50"} ${stop.isBusStand ? "bg-lettering" : "bg-paper"}`}
            />
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <Link
                href={localePath(locale, `/destinations/${stop.placeSlug}`)}
                className={`text-lg hover:text-board hover:underline ${on ? "font-semibold" : "text-slate"}`}
              >
                {town}
              </Link>
              {stopName !== town && <p className="text-slate">{stopName}</p>}
              {stop.isBusStand && <p className="text-slate">{t.route.busStand}</p>}
              {stop.sequence === board && <p className="font-medium text-board">{t.route.board}</p>}
              {stop.sequence === alight && (
                <p className="font-medium text-board">{t.route.alight}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
