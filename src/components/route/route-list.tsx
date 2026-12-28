"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { searchPlaces } from "@/data/places";
import type { Place, RouteSummary } from "@/domain/types";
import { getDictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";
import { placeName } from "../schedule/departure-list";
import { SampleTag } from "../schedule/sample-tag";

export function RouteList({
  routes,
  places,
  locale,
}: {
  routes: RouteSummary[];
  places: Place[];
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const [filter, setFilter] = useState("");
  const towns = new Set(searchPlaces(places, filter).map((place) => place.slug));
  const found = filter.trim()
    ? routes.filter((route) => route.stopSlugs.some((slug) => towns.has(slug)))
    : routes;
  const name = (slug = "") => placeName(places, slug, locale);

  return (
    <>
      <label htmlFor="route-filter" className="block font-medium text-slate">
        {t.routes.filter}
      </label>
      <input
        id="route-filter"
        type="search"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        className="mt-1.5 h-13 w-full max-w-md rounded-control border border-slate/50 bg-paper px-4 text-lg"
      />
      <p role="status" className="mt-4 text-slate">
        {found.length
          ? fill(t.routes.count, { count: found.length })
          : fill(t.routes.none, { text: filter })}
      </p>
      <ul className="mt-3 border-t border-line">
        {found.map((route) => {
          const via = route.stopSlugs.slice(1, -1).map(name).join(", ");
          return (
            <li key={route.slug} className="border-b border-line">
              <Link
                href={localePath(locale, `/routes/${route.slug}`)}
                className="group flex items-center justify-between gap-4 py-4"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block text-xl leading-snug font-semibold group-hover:text-board">
                    {fill(t.routes.title1, {
                      from: name(route.stopSlugs[0]),
                      to: name(route.stopSlugs.at(-1)),
                    })}
                  </span>
                  {via && <span className="block">{fill(t.route.via, { places: via })}</span>}
                  <span className="block text-slate">
                    {route.operatorTypes.map((type) => t.results.operator[type]).join(", ")}.{" "}
                    {fill(t.routes.trips, { count: route.trips })}
                  </span>
                  {route.isSample && <SampleTag label={t.sample.tag} />}
                </span>
                <ChevronRight className="size-5 shrink-0 text-slate" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
