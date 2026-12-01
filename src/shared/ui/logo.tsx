export function Logo() {
  return (
    <span className="flex items-center gap-3">
      <span className="bg-accent text-on-accent flex size-9 items-center justify-center rounded-[10px]">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 5v14M10 5v14M14 5v14M18 5v14M4 15L20 9" />
        </svg>
      </span>
      <span className="font-display text-[22px] font-bold tracking-tight">
        Tallyra
      </span>
    </span>
  );
}
