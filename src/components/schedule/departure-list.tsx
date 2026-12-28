import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { UpcomingDeparture } from "@/domain/departures";
import { formatDate, formatTime } from "@/domain/time";
import type { Departure, Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";
import { findPlace } from "@/data/places";
import { secondaryButton } from "../ui/button-styles";
import { SampleTag } from "./sample-tag";
import { StatusBadge } from "./status-badge";

export function placeName(places: Place[], slug: string, locale: Locale): string {
  return findPlace(places, slug)?.name[locale] ?? slug;
}

function formatDuration(minutes: number, t: Dictionary): string {
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return fill(t.bus.minutes, { minutes });
  if (minutes % 60 === 0) return fill(t.bus.wholeHours, { hours });
  return fill(t.bus.hours, { hours, minutes: minutes % 60 });
}

interface RowProps {
  places: Place[];
  locale: Locale;
  t: Dictionary;
}

/** Timetable rows. Each one opens to show everything we know, and what we do not. */
export function DepartureList({
  departures,
  leftBefore,
  ...shared
}: RowProps & {
  departures: (Departure | UpcomingDeparture)[];
  /** "HH:MM". Buses before this time are marked as gone. */
  leftBefore?: string;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-paper">
      {departures.map((bus) => (
        <DepartureRow
          key={`${bus.id}-${"leavesTomorrow" in bus && bus.leavesTomorrow}`}
          bus={bus}
          hasLeft={leftBefore !== undefined && bus.departureTime < leftBefore}
          {...shared}
        />
      ))}
    </ul>
  );
}

function DepartureRow({
  bus,
  hasLeft,
  places,
  locale,
  t,
}: RowProps & { bus: Departure | UpcomingDeparture; hasLeft: boolean }) {
  const name = (slug: string) => placeName(places, slug, locale);
  const duration = bus.durationMinutes === null ? null : formatDuration(bus.durationMinutes, t);
  const arrival =
    bus.arrivalTime &&
    [
      fill(t.upcoming.arrives, { time: formatTime(bus.arrivalTime) }),
      bus.arrivesDaysLater > 0 && t.bus.nextDay,
      duration,
    ]
      .filter(Boolean)
      .join(", ");

  const details: [string, string][] = [
    [t.bus.board, bus.boardAt?.[locale] ?? t.bus.unknown],
    [t.bus.alight, bus.alightAt?.[locale] ?? t.bus.unknown],
    [t.bus.stops, bus.viaSlugs.map(name).join(", ") || t.bus.unknown],
    [
      t.bus.fullRoute,
      fill(t.bus.routeValue, { from: name(bus.routeFromSlug), to: name(bus.routeToSlug) }),
    ],
    [t.bus.duration, duration ?? t.bus.unknown],
    [t.bus.number, bus.busNumber ?? t.bus.unknown],
    [
      t.bus.fare,
      bus.fareRupees === null ? t.bus.unknown : fill(t.bus.fareNote, { amount: bus.fareRupees }),
    ],
    [
      t.bus.method,
      bus.verificationMethod ? t.bus.methods[bus.verificationMethod] : t.bus.notChecked,
    ],
  ];

  return (
    <li className="p-5 [overflow-wrap:anywhere] sm:px-6">
      <div className="grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-3 sm:grid-cols-[7.5rem_1fr_auto] sm:items-start">
        <div>
          <time
            dateTime={bus.departureTime}
            className={`block text-2xl leading-8 font-bold whitespace-nowrap tabular-nums ${hasLeft ? "text-slate" : ""}`}
          >
            {formatTime(bus.departureTime)}
          </time>
          {"leavesTomorrow" in bus && bus.leavesTomorrow && (
            <span className="text-slate">{t.upcoming.tomorrow}</span>
          )}
          {hasLeft && <span className="text-slate">{t.results.left}</span>}
        </div>
        <div className="min-w-0">
          <p className="text-xl leading-8 font-semibold">{name(bus.toSlug)}</p>
          {bus.viaSlugs.length > 0 && (
            <p className="text-slate">
              {fill(t.upcoming.via, { places: bus.viaSlugs.map(name).join(", ") })}
            </p>
          )}
          <p className="mt-1">
            {[
              bus.operatorName,
              bus.category && t.category[bus.category],
              bus.airConditioned && t.ac,
              t.bus.direct,
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
          <p className="text-slate">{arrival || t.upcoming.noArrival}</p>
          {!bus.daysKnown && <p className="text-slate">{t.upcoming.daysUnknown}</p>}
          <p className="text-slate">{fill(t.upcoming.source, { name: bus.sourceName })}</p>
        </div>
        <div className="col-start-2 flex flex-col items-start gap-1.5 sm:col-start-3 sm:items-end">
          {bus.isSample && <SampleTag label={t.sample.tag} />}
          <StatusBadge status={bus.status} t={t} />
          <span className="text-sm text-slate">
            {bus.lastVerifiedOn
              ? fill(t.verified.on, { date: formatDate(bus.lastVerifiedOn, locale) })
              : t.verified.never}
          </span>
        </div>
      </div>
      <details className="group mt-1 ml-[7.5rem] sm:ml-[8.5rem]">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-board [&::-webkit-details-marker]:hidden">
          {t.bus.details}
          <ChevronDown
            className="size-5 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <dl className="grid gap-x-8 gap-y-3 pt-1 pb-2 max-sm:-ml-[7.5rem] sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-slate">{label}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <Link
          href={localePath(
            locale,
            `/routes/${bus.routeSlug}?${new URLSearchParams({ from: bus.fromSlug, to: bus.toSlug, bus: bus.id })}`,
          )}
          className={`${secondaryButton} mt-2 mb-1 max-sm:-ml-[7.5rem]`}
        >
          {t.route.see}
        </Link>
      </details>
    </li>
  );
}
