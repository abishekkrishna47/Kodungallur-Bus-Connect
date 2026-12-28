"use client";

import Link from "next/link";
import { useState } from "react";
import { searchPlaces } from "@/data/places";
import type { Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, localePath, type Locale } from "@/i18n/config";

export function DestinationList({
  places,
  locale,
  text,
}: {
  places: Place[];
  locale: Locale;
  text: Dictionary["destinations"];
}) {
  const [filter, setFilter] = useState("");
  const found = searchPlaces(places, filter);
  const other = locale === "en" ? "ml" : "en";

  return (
    <>
      <label htmlFor="town-filter" className="block font-medium text-slate">
        {text.filter}
      </label>
      <input
        id="town-filter"
        type="search"
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        className="mt-1.5 h-13 w-full max-w-md rounded-control border border-slate/50 bg-paper px-4 text-lg"
      />
      <p role="status" className="mt-4 text-slate">
        {found.length
          ? fill(text.count, { count: found.length })
          : fill(text.none, { text: filter })}
      </p>
      <ul className="mt-3 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
        {found.map((place) => (
          <li key={place.slug} className="min-w-0 border-b border-line">
            <Link
              href={localePath(locale, `/destinations/${place.slug}`)}
              className="flex min-h-18 items-center justify-between gap-4 py-3 hover:text-board"
            >
              <span className="min-w-0 break-words">
                <span className="block text-xl leading-snug font-semibold">
                  {place.name[locale]}
                </span>
                <span className="text-slate">{place.district[locale]}</span>
              </span>
              <span lang={other} className="min-w-0 text-right break-words text-slate">
                {place.name[other]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
