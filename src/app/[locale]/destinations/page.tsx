import type { Metadata } from "next";
import { DestinationList } from "@/components/destination-list";
import { PageHeader } from "@/components/ui/page-header";
import { getRepository } from "@/data";
import { readLocale } from "@/i18n/page";

// Administrators can add towns at any time, so the list is read on each visit.
export const dynamic = "force-dynamic";

type Props = PageProps<"/[locale]/destinations">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await readLocale(params);
  return { title: t.destinations.title, description: t.destinations.intro };
}

export default async function DestinationsPage({ params }: Props) {
  const { locale, t } = await readLocale(params);
  const places = await getRepository().places();
  return (
    <>
      <PageHeader title={t.destinations.title}>{t.destinations.intro}</PageHeader>
      <div className="page-width pb-20">
        <DestinationList places={places} locale={locale} text={t.destinations} />
      </div>
    </>
  );
}
