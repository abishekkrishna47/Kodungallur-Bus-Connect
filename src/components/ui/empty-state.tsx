import type { ReactNode } from "react";

/** Says plainly that information is missing and what to do next. */
export function EmptyState({
  title,
  body,
  children,
  headingLevel: Heading = "h3",
}: {
  title: string;
  body: string;
  children?: ReactNode;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <div className="rounded-card border border-dashed border-slate/40 bg-paper p-6 [overflow-wrap:anywhere] sm:p-8">
      <Heading className="text-xl font-semibold">{title}</Heading>
      <p className="mt-2 max-w-[62ch] text-slate">{body}</p>
      {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
