"use client";

import { useParams } from "next/navigation";
import { primaryButton } from "@/components/ui/button-styles";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/i18n";

export default function ErrorScreen({ reset }: { error: Error; reset: () => void }) {
  const t = getDictionary(useParams().locale === "ml" ? "ml" : "en").error;
  return (
    <>
      <PageHeader title={t.title}>{t.body}</PageHeader>
      <div className="page-width pb-20">
        <button type="button" onClick={reset} className={primaryButton}>
          {t.retry}
        </button>
      </div>
    </>
  );
}
