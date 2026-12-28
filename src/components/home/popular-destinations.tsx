import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { HOME_PLACE_SLUG } from "@/data/places";
import type { Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";
import { textLink } from "../ui/button-styles";

export function PopularDestinations({
  places,
  locale,
  t,
}: {
  places: Place[];
  locale: Locale;
  t: Dictionary;
}) {
  const other = locale === "en" ? "ml" : "en";
  const href = (slug: string) => localePath(locale, `/find?from=${HOME_PLACE_SLUG}&to=${slug}`);

  return (
    <section aria-labelledby="popular" className="page-width py-14 sm:py-20">
      <h2 id="popular" className="text-3xl leading-tight font-bold sm:text-4xl">
        {t.popular.heading}
      </h2>
      <p className="mt-3 max-w-[62ch] text-slate">{t.popular.note}</p>

      <h3 className="mt-9 text-xl font-semibold">{t.popular.nearby}</h3>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {places
          .filter((place) => place.featured === "nearby")
          .map((place) => (
            <li key={place.slug}>
              <Link
                href={href(place.slug)}
                aria-label={fill(t.popular.findTo, { place: place.name[locale] })}
                className="flex h-full min-h-28 flex-col justify-end rounded-card bg-mist p-3.5 transition-colors hover:bg-line sm:p-5"
              >
                <span className="text-lg leading-tight font-semibold break-words sm:text-2xl">
                  {place.name[locale]}
                </span>
                <span lang={other} className="mt-1 leading-snug text-slate">
                  {place.name[other]}
                </span>
              </Link>
            </li>
          ))}
      </ul>

      <h3 className="mt-10 text-xl font-semibold">{t.popular.further}</h3>
      <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 md:grid-cols-3">
        {places
          .filter((place) => place.featured === "further")
          .map((place) => (
            <li key={place.slug} className="border-b border-line">
              <Link
                href={href(place.slug)}
                aria-label={fill(t.popular.findTo, { place: place.name[locale] })}
                className="group flex min-h-14 items-center justify-between gap-3 font-medium hover:text-board"
              >
                {place.name[locale]}
                <ChevronRight
                  className="size-5 text-slate group-hover:text-board"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
      </ul>
      <Link href={localePath(locale, "/destinations")} className={`${textLink} mt-7 inline-block`}>
        {t.popular.all}
      </Link>
    </section>
  );
}
