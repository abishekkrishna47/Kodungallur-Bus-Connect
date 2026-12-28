"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n";
import { localePath, stripLocale, type Locale } from "@/i18n/config";
import { LogoMark } from "../ui/logo";
import { LanguageSwitcher } from "./language-switcher";
import { navItems } from "./nav-items";

export function SiteHeader({
  locale,
  nav,
  siteName,
}: {
  locale: Locale;
  nav: Dictionary["nav"];
  siteName: string;
}) {
  const current = stripLocale(usePathname());
  const isCurrent = (path: string) =>
    current === path || (path !== "/" && current.startsWith(`${path}/`));
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="page-width flex min-h-16 items-center justify-between gap-3">
        <Link
          href={localePath(locale, "/")}
          onClick={() => setOpen(false)}
          className="flex min-w-0 items-center gap-2.5 py-2 leading-tight font-bold sm:text-lg"
        >
          <LogoMark className="size-9 shrink-0" />
          <span>{siteName}</span>
        </Link>

        <nav aria-label={nav.main} className="hidden lg:block">
          <ul className="flex gap-1">
            {navItems.map(({ key, path }) => (
              <li key={key}>
                <Link
                  href={localePath(locale, path)}
                  aria-current={isCurrent(path) ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-control px-2.5 font-medium whitespace-nowrap text-slate hover:bg-mist hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-board"
                >
                  {nav[key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          <LanguageSwitcher locale={locale} label={nav.language} />
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? nav.closeMenu : nav.openMenu}
            onClick={() => setOpen(!open)}
            className="grid size-11 place-items-center rounded-control hover:bg-mist lg:hidden"
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav
        id="mobile-menu"
        aria-label={nav.main}
        hidden={!open}
        className="border-t border-line lg:hidden"
      >
        <ul className="page-width py-2">
          {navItems.map(({ key, path }) => (
            <li key={key}>
              <Link
                href={localePath(locale, path)}
                onClick={() => setOpen(false)}
                aria-current={isCurrent(path) ? "page" : undefined}
                className="flex min-h-12 items-center text-lg font-medium aria-[current=page]:font-semibold aria-[current=page]:text-board"
              >
                {nav[key]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
