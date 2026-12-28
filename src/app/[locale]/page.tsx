import Link from "next/link";
import { Announcements } from "@/components/home/announcements";
import { ChaloLink } from "@/components/home/chalo-link";
import { PopularDestinations } from "@/components/home/popular-destinations";
import { VerifiedSchedules } from "@/components/home/verified-schedules";
import { JourneyPlanner } from "@/components/journey/journey-planner";
import { DepartureList } from "@/components/schedule/departure-list";
import { textLink } from "@/components/ui/button-styles";
import { EmptyState } from "@/components/ui/empty-state";
import { getRepository } from "@/data";
import { HOME_PLACE_SLUG } from "@/data/places";
import { nextDepartures } from "@/domain/departures";
import { formatTime, kolkataNow, nextDate, toClock } from "@/domain/time";
import { fill, localePath } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

// The next departures depend on the current minute, so this page is built for each visit.
export const dynamic = "force-dynamic";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale, t } = await readLocale(params);
  const repository = getRepository();
  const { date: today, minutes } = kolkataNow();
  const [places, todayBuses, tomorrowBuses, verified, announcements] = await Promise.all([
    repository.places(),
    repository.departuresFrom(HOME_PLACE_SLUG, today, { after: toClock(minutes), limit: 5 }),
    repository.departuresFrom(HOME_PLACE_SLUG, nextDate(today), { limit: 5 }),
    repository.recentlyVerified(3),
    repository.announcements(),
  ]);
  const upcoming = nextDepartures(todayBuses, tomorrowBuses, minutes, 5);

  return (
    <>
      <section className="bg-mist">
        <div className="page-width pt-9 pb-12 sm:pt-16 sm:pb-20">
          <h1 className="mb-6 text-4xl leading-[1.15] font-bold sm:mb-9 sm:text-6xl">
            {t.search.heading}
          </h1>
          <JourneyPlanner
            places={places}
            locale={locale}
            text={t.search}
            problems={t.problems}
            initial={{ from: HOME_PLACE_SLUG, to: "", date: today }}
            today={today}
          />
        </div>
      </section>

      <section aria-labelledby="upcoming" className="page-width pt-14 sm:pt-20">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="upcoming" className="text-3xl leading-tight font-bold sm:text-4xl">
            {t.upcoming.heading}
          </h2>
          <p className="text-slate tabular-nums">
            {fill(t.upcoming.now, { time: formatTime(toClock(minutes)) })}
          </p>
        </div>
        <div className="mt-6">
          {upcoming.length === 0 ? (
            <EmptyState title={t.upcoming.emptyTitle} body={t.upcoming.emptyBody} />
          ) : (
            <>
              <DepartureList departures={upcoming} places={places} locale={locale} t={t} />
              <Link
                href={localePath(locale, `/destinations/${HOME_PLACE_SLUG}`)}
                className={`${textLink} mt-5 inline-block`}
              >
                {t.upcoming.seeAll}
              </Link>
            </>
          )}
        </div>
      </section>

      <PopularDestinations places={places} locale={locale} t={t} />

      <div className="page-width grid gap-12 pb-16 sm:pb-24 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <VerifiedSchedules schedules={verified} places={places} locale={locale} t={t} />
        <div className="space-y-12">
          <Announcements items={announcements} locale={locale} t={t} />
          <ChaloLink t={t} />
        </div>
      </div>
    </>
  );
}
