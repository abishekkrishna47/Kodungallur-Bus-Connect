"use client";

import { ChevronDown } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { findPlace, searchPlaces } from "@/data/places";
import type { Place } from "@/domain/types";
import type { Dictionary } from "@/i18n";
import { fill, type Locale } from "@/i18n/config";

/** Searchable town picker following the WAI-ARIA combobox pattern. */
export function PlaceCombobox({
  places,
  name,
  label,
  value,
  onChange,
  locale,
  text,
  invalid,
  describedBy,
}: {
  places: Place[];
  name: string;
  label: string;
  value: string;
  onChange: (slug: string) => void;
  locale: Locale;
  text: Dictionary["search"];
  invalid: boolean;
  describedBy?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  /** What the passenger is typing. Null means "show the chosen town". */
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const chosen = findPlace(places, value)?.name[locale] ?? "";
  const options = searchPlaces(places, typed ?? "");
  const activeOption = open ? options[active] : undefined;

  function show() {
    setActive(
      typed === null
        ? Math.max(
            0,
            options.findIndex((o) => o.slug === value),
          )
        : 0,
    );
    setOpen(true);
  }

  function choose(slug: string) {
    onChange(slug);
    setTyped(null);
    setOpen(false);
  }

  /** Leaving the field accepts an exact or only match, so a fully typed name is never lost. */
  function settle() {
    if (typed !== null) {
      const only = typed.trim() ? options : [];
      const exact = only.find((o) =>
        [o.name.en, o.name.ml, ...o.aliases].some(
          (n) => n.toLowerCase() === typed.normalize("NFC").trim().toLowerCase(),
        ),
      );
      const match = exact ?? (only.length === 1 ? only[0] : undefined);
      if (match) onChange(match.slug);
      else if (!typed.trim()) onChange("");
    }
    setTyped(null);
    setOpen(false);
  }

  function move(next: number) {
    setActive(next);
    document.getElementById(`${id}-${options[next]?.slug}`)?.scrollIntoView({ block: "nearest" });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      move((active + step + options.length) % options.length);
    } else if (event.key === "Enter" && activeOption) {
      event.preventDefault();
      choose(activeOption.slug);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setTyped(null);
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="block font-medium text-slate">
        {label}
      </label>
      <input type="hidden" name={name} value={value} />
      <div className="relative mt-1.5">
        <input
          ref={input}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={text.placeholder}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeOption && `${id}-${activeOption.slug}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          value={typed ?? chosen}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={(event) => event.target.select()}
          onClick={() => !open && show()}
          onBlur={settle}
          onKeyDown={onKeyDown}
          className="h-13 w-full rounded-control border border-slate/50 bg-paper pr-11 pl-4 text-lg font-semibold placeholder:font-normal placeholder:text-slate aria-invalid:border-bad"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={text.showList}
          onMouseDown={(event) => {
            event.preventDefault();
            input.current?.focus();
            if (open) setOpen(false);
            else show();
          }}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate"
        >
          <ChevronDown className="size-5" aria-hidden="true" />
        </button>
      </div>

      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={!open || options.length === 0}
        className="absolute inset-x-0 z-20 mt-1.5 max-h-72 overflow-y-auto rounded-control border border-line bg-paper p-1.5 shadow-menu"
      >
        {options.map((option, index) => (
          <li
            key={option.slug}
            id={`${id}-${option.slug}`}
            role="option"
            aria-selected={option.slug === value}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option.slug)}
            onMouseMove={() => active !== index && setActive(index)}
            className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-1.5 ${index === active ? "bg-mist" : ""} aria-selected:text-board`}
          >
            <span className="font-semibold">{option.name[locale]}</span>
            <span className="text-right text-slate" lang={locale === "en" ? "ml" : "en"}>
              {option.name[locale === "en" ? "ml" : "en"]}
            </span>
          </li>
        ))}
      </ul>
      {open && options.length === 0 && (
        <p className="absolute inset-x-0 z-20 mt-1.5 rounded-control border border-line bg-paper p-4 shadow-menu">
          {fill(text.noMatch, { text: typed ?? "" })}
        </p>
      )}
      <p role="status" className="sr-only">
        {open && typed ? fill(text.results, { count: options.length }) : ""}
      </p>
    </div>
  );
}
