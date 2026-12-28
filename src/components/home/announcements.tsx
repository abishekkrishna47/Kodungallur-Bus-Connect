import type { Announcement } from "@/domain/types";
import { formatDate } from "@/domain/time";
import type { Dictionary } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { SampleTag } from "../schedule/sample-tag";

export function Announcements({
  items,
  locale,
  t,
}: {
  items: Announcement[];
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <section aria-labelledby="announcements">
      <h2 id="announcements" className="text-2xl font-bold sm:text-3xl">
        {t.announcements.heading}
      </h2>
      {items.length === 0 ? (
        <p className="mt-5 text-slate">{t.announcements.empty}</p>
      ) : (
        <ul className="mt-5 space-y-5">
          {items.map((item) => (
            <li key={item.id}>
              {item.isSample && <SampleTag label={t.sample.tag} />}
              <h3 className="mt-1 text-lg font-semibold">{item.title[locale]}</h3>
              <p>{item.body[locale]}</p>
              <p className="text-slate">{formatDate(item.publishedOn, locale)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
