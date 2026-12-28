"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { primaryButton } from "@/components/ui/button-styles";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/i18n";
import { localePath } from "@/i18n/config";

export default function NotFound() {
  const locale = useParams().locale === "ml" ? "ml" : "en";
  const t = getDictionary(locale).notFound;
  return (
    <>
      <PageHeader title={t.title}>{t.body}</PageHeader>
      <div className="page-width pb-20">
        <Link href={localePath(locale, "/")} className={primaryButton}>
          {t.home}
        </Link>
      </div>
    </>
  );
}
