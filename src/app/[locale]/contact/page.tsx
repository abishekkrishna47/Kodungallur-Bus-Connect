import { Mail } from "lucide-react";
import type { Metadata } from "next";
import { primaryButton } from "@/components/ui/button-styles";
import { PageHeader } from "@/components/ui/page-header";
import { readLocale } from "@/i18n/page";
import { env } from "@/lib/env";

type Props = PageProps<"/[locale]/contact">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await readLocale(params);
  return { title: t.contact.title, description: t.contact.intro };
}

// Stage 10 adds report forms with a review queue here.
export default async function ContactPage({ params }: Props) {
  const { t } = await readLocale(params);
  const email = env.CONTACT_EMAIL;
  return (
    <>
      <PageHeader title={t.contact.title}>
        {email && (
          <p>
            {t.contact.intro} {t.contact.include}
          </p>
        )}
      </PageHeader>
      <div className="page-width pb-20">
        {email ? (
          <>
            <p>
              {t.contact.emailLabel}: <span className="font-semibold break-all">{email}</span>
            </p>
            <a
              href={`mailto:${email}?subject=${encodeURIComponent(t.contact.subject)}`}
              className={`${primaryButton} mt-5`}
            >
              <Mail className="size-5" aria-hidden="true" />
              {t.contact.write}
            </a>
          </>
        ) : (
          <p className="text-lg">{t.contact.noEmail}</p>
        )}
      </div>
    </>
  );
}
