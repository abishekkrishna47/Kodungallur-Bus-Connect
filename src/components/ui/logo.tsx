export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-board" />
      <path d="M9 22V15a5 5 0 0 1 5-5h9" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="9" cy="22.5" r="3.5" fill="#fff" />
      <circle cx="23" cy="10" r="3.5" className="fill-lettering" />
    </svg>
  );
}
