/** Mirrors the year view's layout so nothing jumps when it streams in. */
export function ExpenseYearSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col gap-5 pt-5 motion-reduce:animate-none md:gap-6 md:pt-7"
    >
      <div className="flex items-center justify-between px-4 md:px-10">
        <span className="bg-surface-muted h-9 w-48 rounded-xl" />
        <span className="bg-surface-muted size-11 rounded-xl" />
      </div>
      <div className="bg-surface-muted mx-4 h-24 rounded-[18px] md:mx-10 md:h-40" />
      <div className="flex gap-4 overflow-hidden px-4 md:px-10">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="bg-surface-muted h-[440px] w-[85vw] max-w-80 shrink-0 rounded-[18px] md:w-62"
          />
        ))}
      </div>
    </div>
  );
}
