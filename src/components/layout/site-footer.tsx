import Link from "next/link";
import type { Dictionary } from "@/i18n";
import { localePath, type Locale } from "@/i18n/config";
import { navItems } from "./nav-items";

export function SiteFooter({
  locale,
  t,
  email,
}: {
  locale: Locale;
  t: Dictionary;
  email?: string;
}) {
  return (
    <footer className="mt-auto border-t border-line bg-mist">
      <div className="page-width grid gap-10 py-12 md:grid-cols-[1fr_1fr_1.6fr]">
        <div>
          <h2 className="font-semibold">{t.footer.explore}</h2>
          <ul className="mt-2">
            {navItems.map(({ key, path }) => (
              <li key={key}>
                <Link
                  href={localePath(locale, path)}
                  className="inline-flex min-h-10 items-center text-slate hover:text-ink hover:underline"
                >
                  {t.nav[key]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-semibold">{t.footer.contact}</h2>
          {email ? (
            <a
              href={`mailto:${email}`}
              className="mt-2 inline-flex min-h-10 items-center break-all text-slate underline hover:text-ink"
            >
              {email}
            </a>
          ) : (
            <p className="mt-3 text-slate">{t.contact.noEmail}</p>
          )}
        </div>
        <div>
          <h2 className="font-semibold">{t.footer.disclaimerTitle}</h2>
          <p className="mt-3 text-slate">{t.footer.disclaimer}</p>
          <p className="mt-3 text-slate">{t.about.independent}</p>
        </div>
      </div>
      <div className="page-width">
        <div className="border-t border-line py-6">
          <p className="font-semibold">{t.meta.title}</p>
          <p className="text-slate">{t.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
