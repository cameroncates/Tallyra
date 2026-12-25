import type { CalendarDate } from "@/shared/lib/date";
import {
  carriedFromMonth,
  formatMonthLabel,
  type MonthKey,
} from "@/shared/lib/month";

/** "From Dec" for an expense or income that completing December carried over; null otherwise. */
export function carriedFromLabel(
  entry: { date: CalendarDate; month: MonthKey },
  locale: string,
): string | null {
  const from = carriedFromMonth(entry);
  return from ? `From ${formatMonthLabel(from, locale, "short")}` : null;
}

/** A small neutral tag on a row, e.g. "From Dec". */
export function CarriedTag({ label }: { label: string }) {
  return (
    <span className="bg-surface-muted text-ink-soft shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap">
      {label}
    </span>
  );
}
