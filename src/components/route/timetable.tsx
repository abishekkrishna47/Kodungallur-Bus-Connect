import { formatDate, formatTime } from "@/domain/time";
import type { Place, RouteStop, RouteTrip } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, type Locale } from "@/i18n/config";
import { placeName } from "../schedule/departure-list";
import { SampleTag } from "../schedule/sample-tag";
import { StatusBadge } from "../schedule/status-badge";

export function describeDays(days: RouteTrip["days"], t: Dictionary): string {
  if (!days) return t.route.daysUnknown;
  const regular =
    days.weekdays.length === 7
      ? t.route.everyDay
      : days.weekdays.map((day) => t.route.weekdays[day - 1]).join(", ") || t.route.never;
  return [
    regular,
    days.holidays === false && t.route.noHolidays,
    days.hasExceptions && t.route.someDates,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Stops down the side and trips across, like a printed timetable. */
export function Timetable({
  stops,
  trips,
  chosenTrip,
  places,
  locale,
  t,
}: {
  stops: RouteStop[];
  trips: RouteTrip[];
  chosenTrip?: string;
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const cell = "border-b border-line px-4 py-3 align-top";
  const side = "sticky left-0 z-10 w-36 min-w-36 border-r bg-paper text-left sm:w-44 sm:min-w-44";
  const mark = (trip: RouteTrip) => (trip.id === chosenTrip ? "bg-mist" : "");
  return (
    <div
      role="region"
      aria-labelledby="timetable"
      tabIndex={0}
      className="relative w-fit max-w-full overflow-x-auto rounded-card border border-line"
    >
      <table className="border-separate border-spacing-0">
        <thead>
          <tr>
            <th scope="col" className={`${cell} ${side}`}>
              {t.route.stop}
            </th>
            {trips.map((trip) => (
              <th
                key={trip.id}
                scope="col"
                className={`${cell} ${mark(trip)} w-48 min-w-48 text-left font-normal`}
              >
                {trip.id === chosenTrip && (
                  <span className="block font-semibold text-board">{t.route.yourBus}</span>
                )}
                <span className="block font-semibold">{trip.operatorName}</span>
                <span className="block">
                  {[
                    trip.category && t.category[trip.category],
                    trip.airConditioned && t.ac,
                    trip.busNumber,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stops.map((stop) => (
            <tr key={stop.sequence}>
              <th scope="row" className={`${cell} ${side} font-semibold [overflow-wrap:anywhere]`}>
                {placeName(places, stop.placeSlug, locale)}
              </th>
              {trips.map((trip) => {
                const time = trip.times.find((item) => item.sequence === stop.sequence);
                const shown = time?.departure ?? time?.arrival;
                return (
                  <td key={trip.id} className={`${cell} ${mark(trip)} text-lg tabular-nums`}>
                    {shown ? (
                      <time dateTime={shown} className="font-semibold">
                        {formatTime(shown)}
                      </time>
                    ) : (
                      <span className="text-slate">
                        <span aria-hidden="true">–</span>
                        <span className="sr-only">{t.route.unknownTime}</span>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row" className={`${cell} ${side} border-b-0 font-semibold`}>
              {t.route.runs}
            </th>
            {trips.map((trip) => (
              <td key={trip.id} className={`${cell} ${mark(trip)} border-b-0`}>
                <p>{describeDays(trip.days, t)}</p>
                <div className="mt-3 flex flex-col items-start gap-1.5">
                  {trip.isSample && <SampleTag label={t.sample.tag} />}
                  <StatusBadge status={trip.status} t={t} />
                </div>
                <p className="mt-1.5 text-sm text-slate">
                  {trip.lastVerifiedOn
                    ? fill(t.verified.on, { date: formatDate(trip.lastVerifiedOn, locale) })
                    : t.verified.never}
                </p>
                <p className="text-sm text-slate">
                  {fill(t.upcoming.source, { name: trip.sourceName })}
                </p>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
