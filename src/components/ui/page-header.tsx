import type { ReactNode } from "react";

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="page-width pt-10 pb-8 sm:pt-14">
      <h1 className="text-4xl leading-tight font-bold [overflow-wrap:anywhere] sm:text-5xl">
        {title}
      </h1>
      {children && <div className="mt-4 max-w-[62ch] text-lg text-slate">{children}</div>}
    </div>
  );
}
