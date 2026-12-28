import { Ban, CircleCheck, CircleHelp, TriangleAlert, type LucideIcon } from "lucide-react";
import type { VerificationStatus } from "@/domain/types";
import type { Dictionary } from "@/i18n";

const looks: Record<VerificationStatus, { icon: LucideIcon; className: string }> = {
  operator_verified: { icon: CircleCheck, className: "bg-good-soft text-good" },
  physically_verified: { icon: CircleCheck, className: "bg-good-soft text-good" },
  independently_corroborated: { icon: CircleCheck, className: "bg-good-soft text-good" },
  unverified: { icon: CircleHelp, className: "bg-warn-soft text-warn" },
  conflicting: { icon: TriangleAlert, className: "bg-bad-soft text-bad" },
  discontinued: { icon: Ban, className: "bg-mist text-slate" },
};

/** Icon and words together, so the status never depends on colour alone. */
export function StatusBadge({ status, t }: { status: VerificationStatus; t: Dictionary }) {
  const { icon: Icon, className } = looks[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium ${className}`}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      {t.status[status]}
    </span>
  );
}
