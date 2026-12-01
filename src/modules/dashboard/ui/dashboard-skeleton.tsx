const BLOCK = "bg-surface-muted animate-pulse motion-reduce:animate-none";

/** Mirrors the dashboard's layout so nothing jumps when the data streams in. */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-7">
      <span className="sr-only">Loading your dashboard…</span>
      <div className={`${BLOCK} -mt-4 h-4 w-36 rounded-md`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className={`${BLOCK} h-[132px] rounded-[18px]`} />
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-6">
        <div
          className={`${BLOCK} h-80 min-w-0 flex-[3_1_480px] rounded-[18px]`}
        />
        <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-6">
          <div className={`${BLOCK} h-48 rounded-[18px]`} />
          <div className={`${BLOCK} h-40 rounded-[18px]`} />
        </div>
      </div>
    </div>
  );
}
