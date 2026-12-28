"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { localePath, locales, stripLocale, type Locale } from "@/i18n/config";

const labels: Record<Locale, { short: string; full: string }> = {
  en: { short: "EN", full: "English" },
  ml: { short: "മല", full: "മലയാളം" },
};

/** Changes language and stays on the same page, keeping any search in the address. */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const path = stripLocale(usePathname());
  const router = useRouter();

  function keepSearch(event: MouseEvent, href: string) {
    if (!window.location.search || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    router.push(href + window.location.search);
  }

  return (
    <div role="group" aria-label={label} className="flex rounded-control bg-mist p-1">
      {locales.map((option) => {
        const href = localePath(option, path);
        return (
          <Link
            key={option}
            href={href}
            hrefLang={option}
            lang={option}
            aria-label={labels[option].full}
            aria-current={option === locale ? "true" : undefined}
            onClick={(event) => keepSearch(event, href)}
            className="grid min-h-9 min-w-10 place-items-center rounded-lg px-2 text-sm font-semibold text-slate aria-[current=true]:bg-paper aria-[current=true]:text-ink aria-[current=true]:shadow-sm"
          >
            {labels[option].short}
          </Link>
        );
      })}
    </div>
  );
}
