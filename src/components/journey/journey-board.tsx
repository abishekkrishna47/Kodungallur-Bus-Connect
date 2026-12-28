import type { Place } from "@/domain/types";

/** The journey, lettered like the name board on the front of a Kerala bus: Malayalam first. */
export function JourneyBoard({
  from,
  to,
  label,
  emptyText,
}: {
  from: Place | null;
  to: Place | null;
  label: string;
  emptyText: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid gap-x-6 gap-y-4 rounded-t-panel bg-board px-5 py-6 text-white sm:px-8 md:grid-cols-[minmax(0,1fr)_minmax(3rem,7rem)_minmax(0,1fr)] md:items-center md:py-9 [perspective:600px]"
    >
      <BoardName place={from} emptyText={emptyText} />
      <span aria-hidden="true" className="hidden items-center md:flex">
        <span className="size-3.5 rounded-full bg-white" />
        <span className="h-0.5 grow bg-white/70" />
        <span className="size-3.5 rounded-full bg-lettering" />
      </span>
      <BoardName place={to} emptyText={emptyText} destination />
    </div>
  );
}

function BoardName({
  place,
  emptyText,
  destination = false,
}: {
  place: Place | null;
  emptyText: string;
  destination?: boolean;
}) {
  const color = destination ? "text-lettering" : "text-white";
  return (
    <p className={`${color} ${destination ? "md:text-right" : ""}`}>
      {place ? (
        <span key={place.slug} className="board-name">
          <span
            lang="ml"
            className="block text-[clamp(1.875rem,4.6vw,3.25rem)] leading-[1.25] font-bold"
          >
            {place.name.ml}
          </span>
          <span lang="en" className="block text-lg leading-snug font-medium sm:text-xl">
            {place.name.en}
          </span>
        </span>
      ) : (
        <span className="block text-2xl leading-[1.6] font-medium">{emptyText}</span>
      )}
    </p>
  );
}
