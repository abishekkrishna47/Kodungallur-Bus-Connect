export function SampleTag({ label }: { label: string }) {
  return (
    <span className="inline-block rounded-md border-2 border-bad px-1.5 text-sm leading-6 font-bold whitespace-nowrap text-bad">
      {label}
    </span>
  );
}
