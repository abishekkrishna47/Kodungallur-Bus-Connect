import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { DepartureList } from "@/components/schedule/departure-list";
import { FrequentList } from "@/components/schedule/frequent-list";
import { primaryButton, secondaryButton, textLink } from "@/components/ui/button-styles";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getRepository } from "@/data";
import { findPlace, HOME_PLACE_SLUG } from "@/data/places";
import { nextDepartures } from "@/domain/departures";
import { kolkataNow, nextDate, toClock } from "@/domain/time";
import { fill, localePath } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

type Props = PageProps<"/[locale]/destinations/[slug]">;

export const dynamic = "force-dynamic";

const readPlaces = cache(() => getRepository().places());

async function readTown(params: Props["params"]) {
  const { locale, t } = await readLocale(params);
  const { slug } = await params;
  const places = await readPlaces();
  const town = findPlace(places, slug);
  if (!town) notFound();
  const isHome = town.slug === HOME_PLACE_SLUG;
  const title = fill(isHome ? t.town.homeTitle : t.town.title, { place: town.name[locale] });
  return { locale, t, places, town, isHome, title };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title } = await readTown(params);
  return { title };
}

/** One town: the next buses there and back, from today into tomorrow. */
export default async function TownPage({ params }: Props) {
  const { locale, t, places, town, isHome, title } = await readTown(params);
  const repository = getRepository();
  const { date: today, minutes } = kolkataNow();
  const home = findPlace(places, HOME_PLACE_SLUG);
  const name = town.name[locale];
  const district = town.district[locale];

  const limit = isHome ? 20 : 4;

  const fromHere = async () => {
    const [now, next] = await Promise.all([
      repository.departuresFrom(town.slug, today, { after: toClock(minutes), limit }),
      repository.departuresFrom(town.slug, nextDate(today), { limit }),
    ]);
    return nextDepartures(now, next, minutes, limit);
  };
  const between = async (from: string, to: string) => {
    const [now, next] = await Promise.all([
      repository.departuresBetween(from, to, today),
      repository.departuresBetween(from, to, nextDate(today)),
    ]);
    return nextDepartures(now, next, minutes, limit);
  };
  const directions = isHome
    ? [
        {
          from: town,
          to: null,
          buses: await fromHere(),
          frequent: [],
        },
      ]
    : home
      ? await Promise.all(
          [
            { from: home, to: town },
            { from: town, to: home },
          ].map(async ({ from, to }) => ({
            from,
            to,
            buses: await between(from.slug, to.slug),
            frequent: await repository.frequentBetween(from.slug, to.slug),
          })),
        )
      : [];
  const empty = directions.every(({ buses, frequent }) => buses.length + frequent.length === 0);
  const neighbours = places.filter(
    (place) => place.district.en === town.district.en && place.slug !== town.slug,
  );
  const search = (from: string, to: string) =>
    localePath(locale, `/find?${new URLSearchParams({ from, to })}`);

  return (
    <>
      <PageHeader title={title}>
        <p>
          <span lang={locale === "en" ? "ml" : "en"}>
            {town.name[locale === "en" ? "ml" : "en"]}
          </span>
          , {fill(t.town.district, { district })}
        </p>
      </PageHeader>
      <div className="page-width space-y-14 pb-20">
        {empty ? (
          <EmptyState
            headingLevel="h2"
            title={fill(t.town.noneTitle, { place: name })}
            body={t.town.noneBody}
          >
            {isHome ? (
              <Link href={localePath(locale, "/find")} className={primaryButton}>
                {t.nav.find}
              </Link>
            ) : (
              <>
                <Link href={search(HOME_PLACE_SLUG, town.slug)} className={primaryButton}>
                  {fill(t.town.find, { place: name })}
                </Link>
                <Link href={search(town.slug, HOME_PLACE_SLUG)} className={secondaryButton}>
                  {fill(t.town.back, { place: name })}
                </Link>
              </>
            )}
          </EmptyState>
        ) : (
          directions.map(({ from, to, buses, frequent }) => (
            <section key={from.slug} aria-labelledby={to ? `from-${from.slug}` : undefined}>
              {to && (
                <h2
                  id={`from-${from.slug}`}
                  className="mb-5 text-2xl font-bold [overflow-wrap:anywhere] sm:text-3xl"
                >
                  {fill(t.town.out, { from: from.name[locale], to: to.name[locale] })}
                </h2>
              )}
              {frequent.length > 0 && (
                <div className="mb-6">
                  <FrequentList
                    services={frequent}
                    fromSlug={from.slug}
                    places={places}
                    locale={locale}
                    t={t}
                  />
                </div>
              )}
              {buses.length > 0 ? (
                <DepartureList departures={buses} places={places} locale={locale} t={t} />
              ) : (
                to &&
                frequent.length === 0 && (
                  <EmptyState
                    title={t.find.noneTitle}
                    body={fill(t.find.noneBody, {
                      from: from.name[locale],
                      to: to.name[locale],
                    })}
                  />
                )
              )}
              {to && buses.length > 0 && (
                <Link href={search(from.slug, to.slug)} className={`${textLink} mt-5 inline-block`}>
                  {t.town.seeAll}
                </Link>
              )}
            </section>
          ))
        )}
        {neighbours.length > 0 && (
          <section aria-labelledby="neighbours">
            <h2 id="neighbours" className="text-xl font-semibold">
              {fill(t.town.more, { district })}
            </h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {neighbours.map((place) => (
                <li key={place.slug}>
                  <Link
                    href={localePath(locale, `/destinations/${place.slug}`)}
                    className={secondaryButton}
                  >
                    {place.name[locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
