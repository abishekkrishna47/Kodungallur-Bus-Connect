import { formatTime } from "@/domain/time";
import type { Place, UntimedDeparture } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, type Locale } from "@/i18n/config";
import { placeName } from "./departure-list";
import { SampleTag } from "./sample-tag";
import { StatusBadge } from "./status-badge";

/** Buses that make the journey, but at a time we do not know. Kept apart from timed results. */
export function UntimedList({
  buses,
  from,
  to,
  places,
  locale,
  t,
}: {
  buses: UntimedDeparture[];
  from: string;
  to: string;
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <section aria-labelledby="untimed" className="mt-10">
      <h3 id="untimed" className="text-2xl font-bold">
        {fill(t.find.untimedTitle, { place: from })}
      </h3>
      <p className="mt-2 max-w-[62ch] text-slate">{fill(t.find.untimedBody, { from, to })}</p>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {buses.map((bus) => (
          <li
            key={bus.id}
            className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-4"
          >
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <p className="font-semibold">
                {fill(t.find.known[bus.knownPosition], {
                  place: placeName(places, bus.knownSlug, locale),
                  time: formatTime(bus.knownTime),
                  from,
                })}
              </p>
              <p>
                {[bus.operatorName, bus.category && t.category[bus.category]]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <p className="text-slate">
                {t.bus.fullRoute}:{" "}
                {fill(t.bus.routeValue, {
                  from: placeName(places, bus.routeFromSlug, locale),
                  to: placeName(places, bus.routeToSlug, locale),
                })}
              </p>
              {!bus.daysKnown && <p className="text-slate">{t.upcoming.daysUnknown}</p>}
              <p className="text-slate">{fill(t.upcoming.source, { name: bus.sourceName })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {bus.isSample && <SampleTag label={t.sample.tag} />}
              <StatusBadge status={bus.status} t={t} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
