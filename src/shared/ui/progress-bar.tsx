interface ProgressBarProps {
  /** 0–100; values outside the range are clamped. */
  percent: number;
  label: string;
  size?: "small" | "medium";
}

export function ProgressBar({
  percent,
  label,
  size = "small",
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={`bg-surface-muted overflow-hidden rounded-full ${size === "medium" ? "h-2.5" : "h-2"}`}
    >
      <div
        className="bg-accent h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
