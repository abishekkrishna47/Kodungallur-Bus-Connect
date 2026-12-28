"use client";

import { ArrowUpDown, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent } from "react";
import { findPlace } from "@/data/places";
import type { JourneyProblem } from "@/domain/journey";
import type { Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { primaryButton } from "../ui/button-styles";
import { JourneyBoard } from "./journey-board";
import { PlaceCombobox } from "./place-combobox";

/** The board and the search form. It opens /find, where the server checks everything again. */
export function JourneyPlanner({
  places,
  locale,
  text,
  problems,
  initial,
  today,
  initialProblem = null,
}: {
  places: Place[];
  locale: Locale;
  text: Dictionary["search"];
  problems: Dictionary["problems"];
  initial: { from: string; to: string; date: string };
  today: string;
  initialProblem?: JourneyProblem | null;
}) {
  const router = useRouter();
  const [searching, startSearch] = useTransition();
  const problemId = useId();
  const dateId = useId();
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [date, setDate] = useState(initial.date);
  const [problem, setProblem] = useState<JourneyProblem | null>(initialProblem);

  function check(): JourneyProblem | null {
    if (!from) return "missing_from";
    if (!to) return "missing_to";
    if (from === to) return "same_place";
    if (!date) return "bad_date";
    if (date < today) return "past_date";
    return null;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = check();
    setProblem(found);
    if (found) return;
    startSearch(() =>
      router.push(localePath(locale, `/find?${new URLSearchParams({ from, to, date })}`)),
    );
  }

  const change = (set: (value: string) => void) => (value: string) => {
    set(value);
    setProblem(null);
  };
  const dateProblem = problem === "bad_date" || problem === "past_date";
  const describedBy = problem ? problemId : undefined;

  return (
    <div className="rounded-panel bg-paper shadow-panel">
      <JourneyBoard
        from={findPlace(places, from)}
        to={findPlace(places, to)}
        label={text.boardLabel}
        emptyText={text.chooseDestination}
      />
      <form
        action={localePath(locale, "/find")}
        onSubmit={submit}
        noValidate
        className="rounded-b-panel border border-t-0 border-line p-5 sm:p-8"
      >
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_11.5rem_auto] lg:items-end">
          <PlaceCombobox
            places={places}
            name="from"
            label={text.from}
            value={from}
            onChange={change(setFrom)}
            locale={locale}
            text={text}
            invalid={problem === "missing_from" || problem === "same_place"}
            describedBy={describedBy}
          />
          <button
            type="button"
            aria-label={text.swap}
            title={text.swap}
            onClick={() => {
              setFrom(to);
              setTo(from);
              setProblem(null);
            }}
            className="-my-1 grid size-11 place-items-center justify-self-center rounded-full border border-line hover:bg-mist md:my-0 md:mb-1 md:self-end"
          >
            <ArrowUpDown className="size-5 md:rotate-90" aria-hidden="true" />
          </button>
          <PlaceCombobox
            places={places}
            name="to"
            label={text.to}
            value={to}
            onChange={change(setTo)}
            locale={locale}
            text={text}
            invalid={
              problem === "missing_to" || problem === "same_place" || problem === "unknown_place"
            }
            describedBy={describedBy}
          />
          <div className="md:col-span-3 lg:col-span-1">
            <label htmlFor={dateId} className="block font-medium text-slate">
              {text.date}
            </label>
            <input
              id={dateId}
              name="date"
              type="date"
              min={today}
              value={date}
              onChange={(event) => change(setDate)(event.target.value)}
              aria-invalid={dateProblem || undefined}
              aria-describedby={describedBy}
              className="mt-1.5 h-13 w-full min-w-0 appearance-none rounded-control border border-slate/50 bg-paper px-4 text-left text-lg font-semibold aria-invalid:border-bad"
            />
          </div>
          <button
            type="submit"
            aria-disabled={searching || undefined}
            className={`${primaryButton} h-13 px-6 text-lg whitespace-nowrap md:col-span-3 lg:col-span-1`}
          >
            <Search className="size-5" aria-hidden="true" />
            {searching ? text.searching : text.submit}
          </button>
        </div>
        <p id={problemId} role="alert" className={problem ? "mt-4 font-medium text-bad" : ""}>
          {problem && problems[problem]}
        </p>
      </form>
    </div>
  );
}
