export default function AppLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-7">
      <span className="sr-only">Loading…</span>
      <div className="flex flex-col gap-2">
        <div className="bg-surface-muted h-4 w-28 animate-pulse rounded-md" />
        <div className="bg-surface-muted h-9 w-56 animate-pulse rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            className="bg-surface-muted h-32 animate-pulse rounded-[18px]"
          />
        ))}
      </div>
      <div className="bg-surface-muted h-72 animate-pulse rounded-[18px]" />
    </div>
  );
}
