/** Mirrors the month view's layout so nothing jumps when the real content streams in. */
export function ExpenseMonthSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col gap-6 motion-reduce:animate-none"
    >
      <div className="flex items-center gap-1">
        <span className="size-11" />
        <span className="bg-surface-muted h-6 w-44 rounded-lg" />
        <span className="size-11" />
      </div>
      <div className="bg-surface-muted h-36 rounded-[22px]" />
      <div className="flex flex-col gap-5">
        <div className="flex gap-2">
          {[64, 96, 100].map((width) => (
            <span
              key={width}
              className="bg-surface-muted h-11 rounded-full"
              style={{ width }}
            />
          ))}
        </div>
        <div className="flex flex-col gap-2.5">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="bg-surface-muted h-[68px] rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
