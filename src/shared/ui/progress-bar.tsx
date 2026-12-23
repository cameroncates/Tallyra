interface ProgressBarProps {
  /** 0–100; values outside the range are clamped. */
  percent: number;
  label: string;
  size?: "small" | "medium";
  /** "inverse" is for use on an accent-colored surface; "income" fills green. */
  tone?: "default" | "inverse" | "income";
}

const TONE_CLASS_NAMES = {
  default: { track: "bg-surface-muted", fill: "bg-accent" },
  inverse: { track: "bg-on-accent/25", fill: "bg-on-accent" },
  income: { track: "bg-surface-muted", fill: "bg-tone-green" },
} as const;

export function ProgressBar({
  percent,
  label,
  size = "small",
  tone = "default",
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const { track, fill } = TONE_CLASS_NAMES[tone];

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={`${track} overflow-hidden rounded-full ${size === "medium" ? "h-2.5" : "h-2"}`}
    >
      <div
        className={`${fill} ease-emphasized h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
