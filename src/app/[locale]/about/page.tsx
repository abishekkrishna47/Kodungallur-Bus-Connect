import type { Metadata } from "next";
import { StatusBadge } from "@/components/schedule/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { REVIEW_DAYS } from "@/domain/review";
import { VERIFICATION_STATUSES } from "@/domain/types";
import { fill } from "@/i18n/config";
import { readLocale } from "@/i18n/page";

type Props = PageProps<"/[locale]/about">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await readLocale(params);
  return { title: t.about.title, description: t.about.intro };
}

export default async function AboutPage({ params }: Props) {
  const { t } = await readLocale(params);
  return (
    <>
      <PageHeader title={t.about.title}>{t.about.intro}</PageHeader>
      <div className="page-width space-y-12 pb-20">
        <section id="checks" className="max-w-[68ch]">
          <h2 className="text-2xl font-bold sm:text-3xl">{t.about.checkTitle}</h2>
          <p className="mt-3">{t.about.checkBody}</p>
        </section>
        <section>
          <h2 className="text-2xl font-bold sm:text-3xl">{t.about.statusTitle}</h2>
          <dl className="mt-5 divide-y divide-line border-y border-line">
            {VERIFICATION_STATUSES.map((status) => {
              const days = REVIEW_DAYS[status];
              return (
                <div key={status} className="grid gap-2 py-4 md:grid-cols-[18rem_1fr] md:gap-6">
                  <dt>
                    <StatusBadge status={status} t={t} />
                  </dt>
                  <dd>
                    <p>{t.about.statusMeaning[status]}</p>
                    <p className="text-slate">
                      {days === null ? t.about.noReview : fill(t.about.review, { days })}
                    </p>
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
        <section className="max-w-[68ch]">
          <h2 className="text-2xl font-bold sm:text-3xl">{t.about.limitsTitle}</h2>
          <p className="mt-3">{t.about.limitsBody}</p>
          <p className="mt-3">{t.about.independent}</p>
        </section>
      </div>
    </>
  );
}
