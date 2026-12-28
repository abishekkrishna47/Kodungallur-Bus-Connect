import Link from "next/link";
import { formatDate } from "@/domain/time";
import type { Alternatives, Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";
import { placeName } from "../schedule/departure-list";
import { primaryButton, secondaryButton } from "../ui/button-styles";
import { EmptyState } from "../ui/empty-state";

/** When no bus is listed: another date first, then nearby towns that do have one. */
export function NothingFound({
  from,
  to,
  date,
  alternatives,
  places,
  locale,
  t,
}: {
  from: Place;
  to: Place;
  date: string;
  alternatives: Alternatives;
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const names = { from: from.name[locale], to: to.name[locale] };
  const { nextDate, towns } = alternatives;
  const search = (start: string, end: string, day: string) =>
    localePath(locale, `/find?${new URLSearchParams({ from: start, to: end, date: day })}`);

  const groups = [
    { side: "to", title: fill(t.find.nearbyTo, { place: names.from }) },
    { side: "from", title: fill(t.find.nearbyFrom, { place: names.to }) },
  ]
    .map((group) => ({ ...group, towns: towns.filter((town) => town.side === group.side) }))
    .filter((group) => group.towns.length > 0);

  return (
    <>
      {nextDate ? (
        <EmptyState title={t.find.noneThatDayTitle} body={fill(t.find.noneThatDayBody, names)}>
          <Link href={search(from.slug, to.slug, nextDate)} className={primaryButton}>
            {fill(t.find.nextDate, { date: formatDate(nextDate, locale) })}
          </Link>
        </EmptyState>
      ) : (
        <EmptyState title={t.find.noneTitle} body={fill(t.find.noneBody, names)} />
      )}
      {groups.map((group) => (
        <section key={group.side} aria-labelledby={`nearby-${group.side}`} className="mt-8">
          <h3 id={`nearby-${group.side}`} className="text-xl font-semibold">
            {group.title}
          </h3>
          <p className="mt-1 text-slate">{t.find.nearbyNote}</p>
          <ul className="mt-4 flex flex-wrap gap-3">
            {group.towns.map((town) => {
              const [start, end] =
                group.side === "to" ? [from.slug, town.slug] : [town.slug, to.slug];
              return (
                <li key={town.slug}>
                  <Link href={search(start, end, date)} className={`${secondaryButton} py-2`}>
                    {fill(t.find.nearbyLink, {
                      from: placeName(places, start, locale),
                      to: placeName(places, end, locale),
                      count:
                        town.buses === 1
                          ? t.find.oneBus
                          : fill(t.find.manyBuses, { count: town.buses }),
                    })}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
