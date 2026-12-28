import type { Metadata } from "next";
import Link from "next/link";
import { RouteList } from "@/components/route/route-list";
import { primaryButton } from "@/components/ui/button-styles";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getRepository } from "@/data";
import { localePath } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

type Props = PageProps<"/[locale]/routes">;

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await readLocale(params);
  return { title: t.routes.title, description: t.routes.intro };
}

export default async function RoutesPage({ params }: Props) {
  const { locale, t } = await readLocale(params);
  const repository = getRepository();
  const [routes, places] = await Promise.all([repository.routes(), repository.places()]);
  return (
    <>
      <PageHeader title={t.routes.title}>{routes.length > 0 && t.routes.intro}</PageHeader>
      <div className="page-width pb-20">
        {routes.length > 0 ? (
          <RouteList routes={routes} places={places} locale={locale} />
        ) : (
          <EmptyState headingLevel="h2" title={t.routes.emptyTitle} body={t.routes.emptyBody}>
            <Link href={localePath(locale, "/find")} className={primaryButton}>
              {t.routes.action}
            </Link>
          </EmptyState>
        )}
      </div>
    </>
  );
}
