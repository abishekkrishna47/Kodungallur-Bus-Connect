import { formatTime } from "@/domain/time";
import type { FrequentService, Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, type Locale } from "@/i18n/config";
import { placeName } from "./departure-list";
import { SampleTag } from "./sample-tag";
import { StatusBadge } from "./status-badge";

/** Services known as an interval. Shown as an interval, never as made-up departure times. */
export function FrequentList({
  services,
  fromSlug,
  places,
  locale,
  t,
}: {
  services: FrequentService[];
  fromSlug: string;
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const name = (slug: string) => placeName(places, slug, locale);
  return (
    <section aria-labelledby={`frequent-${fromSlug}`} className="rounded-card bg-mist p-5 sm:p-6">
      <h3 id={`frequent-${fromSlug}`} className="text-xl font-semibold">
        {t.find.frequentTitle}
      </h3>
      <ul className="mt-2 divide-y divide-line">
        {services.map((service) => {
          const times = {
            first: formatTime(service.firstTime),
            last: formatTime(service.lastTime),
            place: name(service.routeFromSlug),
          };
          return (
            <li key={service.id} className="flex flex-wrap justify-between gap-x-6 gap-y-3 py-4">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p className="text-2xl leading-tight font-bold">
                  {fill(t.find.every, { min: service.minMinutes, max: service.maxMinutes })}
                </p>
                <p className="mt-1 text-lg">
                  {fill(
                    service.routeFromSlug === fromSlug ? t.find.between : t.find.betweenAt,
                    times,
                  )}
                </p>
                {service.viaSlugs.length > 0 && (
                  <p className="text-slate">
                    {fill(t.upcoming.via, { places: service.viaSlugs.map(name).join(", ") })}
                  </p>
                )}
                {service.operatorName && <p>{service.operatorName}</p>}
                <p className="text-slate">
                  {fill(t.upcoming.source, { name: service.sourceName })}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {service.isSample && <SampleTag label={t.sample.tag} />}
                <StatusBadge status={service.status} t={t} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-slate">{t.find.frequentNote}</p>
    </section>
  );
}
