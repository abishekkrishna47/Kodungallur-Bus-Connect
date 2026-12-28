import { ExternalLink } from "lucide-react";
import type { Dictionary } from "@/i18n";
import { CHALO_ANDROID_URL, CHALO_URL } from "@/lib/links";
import { secondaryButton } from "../ui/button-styles";

export function ChaloLink({ t }: { t: Dictionary }) {
  return (
    <section aria-labelledby="chalo">
      <h2 id="chalo" className="text-xl font-semibold">
        {t.chalo.heading}
      </h2>
      <p className="mt-2 max-w-[62ch] text-slate">{t.chalo.body}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {[
          [CHALO_URL, t.chalo.link],
          [CHALO_ANDROID_URL, t.chalo.android],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryButton}
          >
            {label}
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}
