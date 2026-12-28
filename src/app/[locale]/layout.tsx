import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getRepository } from "@/data";
import { locales } from "@/i18n/config";
import { readLocale } from "@/i18n/page";
import { env } from "@/lib/env";
import "../globals.css";

type Props = { params: Promise<{ locale: string }>; children: ReactNode };

export const viewport: Viewport = { themeColor: "#ffffff" };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, t } = await readLocale(params);
  return {
    metadataBase: new URL(env.SITE_URL),
    title: { default: t.meta.title, template: `%s | ${t.meta.title}` },
    description: t.meta.description,
    openGraph: {
      type: "website",
      siteName: t.meta.title,
      title: t.meta.title,
      description: t.meta.description,
      locale: locale === "ml" ? "ml_IN" : "en_IN",
    },
    // Invented timings must never reach a search engine.
    robots: getRepository().kind === "sample" ? { index: false, follow: false } : undefined,
  };
}

export default async function RootLayout({ params, children }: Props) {
  const { locale, t } = await readLocale(params);
  return (
    <html lang={locale === "ml" ? "ml-IN" : "en-IN"} data-scroll-behavior="smooth">
      <body className="flex min-h-dvh flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-ink focus:px-4 focus:py-3 focus:text-white"
        >
          {t.skip}
        </a>
        {getRepository().kind === "sample" && (
          <p role="note" className="bg-bad px-5 py-2.5 text-center font-semibold text-white">
            {t.sample.banner}
          </p>
        )}
        <SiteHeader locale={locale} nav={t.nav} siteName={t.meta.title} />
        <main id="content" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <SiteFooter locale={locale} t={t} email={env.CONTACT_EMAIL} />
      </body>
    </html>
  );
}
