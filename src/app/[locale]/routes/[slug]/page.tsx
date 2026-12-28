import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { RouteMap, type MapStop } from "@/components/route/route-map";
import { StopList } from "@/components/route/stop-list";
import { Timetable } from "@/components/route/timetable";
import { placeName } from "@/components/schedule/departure-list";
import { primaryButton, secondaryButton } from "@/components/ui/button-styles";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getRepository } from "@/data";
import { findJourney } from "@/domain/route";
import { fill, localePath } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

type Props = PageProps<"/[locale]/routes/[slug]">;

export const dynamic = "force-dynamic";

const readRoute = cache(async (slug: string) => {
  // Route addresses are short and simple. Anything else is not worth asking the database about.
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const repository = getRepository();
  const [route, places] = await Promise.all([repository.route(slug), repository.places()]);
  return route && { route, places };
});

async function readPage(params: Props["params"]) {
  const { locale, t } = await readLocale(params);
  const found = await readRoute((await params).slug);
  const first = found?.route.stops[0];
  const last = found?.route.stops.at(-1);
  if (!found || !first || !last) notFound();
  const name = (slug: string) => placeName(found.places, slug, locale);
  const ends = { from: name(first.placeSlug), to: name(last.placeSlug) };
  const via = [...new Set(found.route.stops.slice(1, -1).map((stop) => name(stop.placeSlug)))].join(
    ", ",
  );
  return { ...found, locale, t, name, ends, via, first, last };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, ends, via } = await readPage(params);
  return {
    title: fill(t.routes.title1, ends),
    description: via ? fill(t.route.via, { places: via }) : undefined,
  };
}

export default async function RoutePage({ params, searchParams }: Props) {
  const { route, places, locale, t, name, ends, via, first, last } = await readPage(params);
  const { from, to, bus } = await searchParams;
  const journey = findJourney(route.stops, from, to);
  const onJourney = (sequence: number) =>
    !journey || (sequence >= journey.board && sequence <= journey.alight);

  const mapStops = route.stops.flatMap((stop): MapStop[] =>
    stop.location
      ? [
          {
            ...stop.location,
            label: name(stop.placeSlug),
            isBusStand: stop.isBusStand && stop.isExact,
            isOnJourney: onJourney(stop.sequence),
            isEnd: journey
              ? stop.sequence === journey.board || stop.sequence === journey.alight
              : stop === first || stop === last,
          },
        ]
      : [],
  );
  const missing = route.stops.filter((stop) => !stop.location).map((stop) => name(stop.placeSlug));
  const search = new URLSearchParams({
    from: journey ? String(from) : first.placeSlug,
    to: journey ? String(to) : last.placeSlug,
  });

  return (
    <>
      <PageHeader title={fill(t.routes.title1, ends)}>
        {via ? fill(t.route.via, { places: via }) : route.stops.length === 2 && t.route.direct}
      </PageHeader>
      <div className="page-width space-y-14 pb-20">
        <div className="flex flex-wrap gap-3">
          <Link href={localePath(locale, `/find?${search}`)} className={primaryButton}>
            {t.route.find}
          </Link>
          {route.returnSlug && (
            <Link
              href={localePath(locale, `/routes/${route.returnSlug}`)}
              className={secondaryButton}
            >
              {t.route.back}
            </Link>
          )}
          <Link href={localePath(locale, "/routes")} className={secondaryButton}>
            {t.route.all}
          </Link>
        </div>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-labelledby="map">
            <h2 id="map" className="mb-5 text-2xl font-bold sm:text-3xl">
              {t.route.map}
            </h2>
            {mapStops.length > 1 ? (
              <>
                <RouteMap
                  stops={mapStops}
                  label={fill(t.route.mapLabel, ends)}
                  credit={t.route.credit}
                  failedText={t.route.tilesFailed}
                />
                <p className="mt-3 text-slate">
                  {t.route.mapNote} {route.stops.some((stop) => !stop.isExact) && t.route.townOnly}
                </p>
              </>
            ) : (
              <EmptyState title={t.route.noMap} body="" />
            )}
            {missing.length > 0 && mapStops.length > 1 && (
              <p className="mt-2 text-slate">
                {fill(t.route.missing, { places: missing.join(", ") })}
              </p>
            )}
          </section>
          <section aria-labelledby="stops">
            <h2 id="stops" className="mb-5 text-2xl font-bold sm:text-3xl">
              {t.route.stops}
            </h2>
            <StopList
              stops={route.stops}
              board={journey?.board}
              alight={journey?.alight}
              places={places}
              locale={locale}
              t={t}
            />
          </section>
        </div>

        <section>
          <h2 id="timetable" className="text-2xl font-bold sm:text-3xl">
            {t.route.timetable}
          </h2>
          <p className="mt-2 mb-5 text-slate">
            {t.route.legend}{" "}
            {route.trips.length > 1 && (
              <span className={route.trips.length < 5 ? "lg:hidden" : ""}>{t.route.scroll}</span>
            )}
          </p>
          <Timetable
            stops={route.stops}
            trips={route.trips}
            chosenTrip={typeof bus === "string" ? bus : undefined}
            places={places}
            locale={locale}
            t={t}
          />
        </section>
      </div>
    </>
  );
}
