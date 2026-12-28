import type { Metadata } from "next";
import Link from "next/link";
import { ChaloLink } from "@/components/home/chalo-link";
import { JourneyPlanner } from "@/components/journey/journey-planner";
import { NothingFound } from "@/components/journey/nothing-found";
import { ResultsExplorer } from "@/components/journey/results-explorer";
import { FrequentList } from "@/components/schedule/frequent-list";
import { UntimedList } from "@/components/schedule/untimed-list";
import { secondaryButton } from "@/components/ui/button-styles";
import { PageHeader } from "@/components/ui/page-header";
import { getRepository } from "@/data";
import { HOME_PLACE_SLUG } from "@/data/places";
import { parseFilters } from "@/domain/filters";
import { parseJourney } from "@/domain/journey";
import { packDepartures } from "@/domain/pack";
import { formatDate, kolkataNow, nextDate, toClock } from "@/domain/time";
import { fill, localePath } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

export async function generateMetadata({ params }: PageProps<"/[locale]/find">): Promise<Metadata> {
  const { t } = await readLocale(params);
  return { title: t.find.title, robots: { index: false, follow: true } };
}

export default async function FindPage({ params, searchParams }: PageProps<"/[locale]/find">) {
  const { locale, t } = await readLocale(params);
  const query = await searchParams;
  const { date: today, minutes } = kolkataNow();
  const repository = getRepository();
  const places = await repository.places();
  const journey = parseJourney(query, today, places);
  const searched = Boolean(query.from || query.to);
  const { from, to, date, problem } = journey;
  const ready = !problem && from && to;
  const [buses, untimed, frequent] = ready
    ? await Promise.all([
        repository.departuresBetween(from.slug, to.slug, date),
        repository.untimedBetween(from.slug, to.slug, date),
        repository.frequentBetween(from.slug, to.slug),
      ])
    : [[], [], []];
  const alternatives =
    ready && buses.length + untimed.length + frequent.length === 0
      ? await repository.alternatives(from.slug, to.slug, date)
      : null;
  const names = { from: from?.name[locale] ?? "", to: to?.name[locale] ?? "" };

  return (
    <>
      <PageHeader title={t.find.title} />
      <div className="page-width pb-16">
        <JourneyPlanner
          places={places}
          // A new search in the address resets the form to match it.
          key={`${from?.slug}-${to?.slug}-${date}-${problem}`}
          locale={locale}
          text={t.search}
          problems={t.problems}
          initial={{
            from: from?.slug ?? (searched ? "" : HOME_PLACE_SLUG),
            to: to?.slug ?? "",
            date,
          }}
          today={today}
          initialProblem={searched ? problem : null}
        />
        {ready && (
          <section aria-labelledby="results" className="mt-12">
            <h2 id="results" className="text-3xl leading-tight font-bold [overflow-wrap:anywhere]">
              {fill(t.find.resultTitle, names)}
            </h2>
            <p className="mt-1 text-slate">
              {fill(t.find.onDate, { date: formatDate(date, locale) })}
            </p>
            <div className="mt-6">
              {alternatives && (
                <NothingFound
                  from={from}
                  to={to}
                  date={date}
                  alternatives={alternatives}
                  places={places}
                  locale={locale}
                  t={t}
                />
              )}
              {frequent.length > 0 && (
                <div className="mb-8">
                  <FrequentList
                    services={frequent}
                    fromSlug={from.slug}
                    places={places}
                    locale={locale}
                    t={t}
                  />
                </div>
              )}
              {frequent.length > 0 && buses.length > 0 && (
                <h3 className="mb-4 text-2xl font-bold">{t.find.timedTitle}</h3>
              )}
              {buses.length > 0 && (
                <ResultsExplorer
                  key={`${from.slug}-${to.slug}-${date}`}
                  packed={packDepartures(buses)}
                  places={places}
                  locale={locale}
                  initialFilters={parseFilters(query)}
                  timeNow={date === today ? toClock(minutes) : undefined}
                  tomorrowHref={localePath(
                    locale,
                    `/find?from=${from.slug}&to=${to.slug}&date=${nextDate(today)}`,
                  )}
                />
              )}
              {untimed.length > 0 && (
                <UntimedList buses={untimed} {...names} places={places} locale={locale} t={t} />
              )}
            </div>
            {repository.kind === "sample" && buses.length > 0 && (
              <p className="mt-4 text-slate">{t.find.sampleNote}</p>
            )}
            <Link
              href={localePath(locale, `/find?from=${to.slug}&to=${from.slug}&date=${date}`)}
              className={`${secondaryButton} mt-6`}
            >
              {t.find.reverse}
            </Link>
          </section>
        )}
        <div className="mt-14 border-t border-line pt-10">
          <ChaloLink t={t} />
        </div>
      </div>
    </>
  );
}
