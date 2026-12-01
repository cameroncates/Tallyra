import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  value: ReactNode;
  /** A short line under the value: a trend, a progress bar or a hint. */
  children?: ReactNode;
}

export function StatCard({ label, value, children }: StatCardProps) {
  return (
    <div className="border-border bg-surface flex flex-col gap-2.5 rounded-[18px] border px-6 py-5">
      <span className="text-muted text-sm font-medium">{label}</span>
      <span className="font-display text-[32px] leading-tight font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      {children}
    </div>
  );
}
