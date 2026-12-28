import Link from "next/link";
import type { Departure, Place } from "@/domain/types";
import { formatDate, formatTime } from "@/domain/time";
import type { Dictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";
import { placeName } from "../schedule/departure-list";
import { SampleTag } from "../schedule/sample-tag";
import { StatusBadge } from "../schedule/status-badge";
import { secondaryButton, textLink } from "../ui/button-styles";
import { EmptyState } from "../ui/empty-state";

export function VerifiedSchedules({
  schedules,
  places,
  locale,
  t,
}: {
  schedules: Departure[];
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const howHref = localePath(locale, "/about#checks");
  return (
    <section aria-labelledby="verified">
      <h2 id="verified" className="text-2xl font-bold sm:text-3xl">
        {t.verified.heading}
      </h2>
      <div className="mt-5">
        {schedules.length === 0 ? (
          <EmptyState title={t.verified.emptyTitle} body={t.verified.emptyBody}>
            <Link href={howHref} className={secondaryButton}>
              {t.verified.how}
            </Link>
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {schedules.map((item) => (
                <li key={item.id} className="py-4">
                  <p className="font-semibold">
                    {fill(t.find.resultTitle, {
                      from: placeName(places, item.fromSlug, locale),
                      to: placeName(places, item.toSlug, locale),
                    })}
                    , {formatTime(item.departureTime)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {item.isSample && <SampleTag label={t.sample.tag} />}
                    <StatusBadge status={item.status} t={t} />
                    {item.lastVerifiedOn && (
                      <span className="text-slate">
                        {fill(t.verified.on, { date: formatDate(item.lastVerifiedOn, locale) })}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <Link href={howHref} className={`${textLink} mt-5 inline-block`}>
              {t.verified.how}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
