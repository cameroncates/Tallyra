import { formatMonthLabel, monthKeyOf } from "@/shared/lib/month";
import type { Expense } from "../domain/expense";

/** "From Dec" for an expense that completing December carried over; null otherwise. */
export function carriedFromLabel(
  expense: Pick<Expense, "carriedFrom">,
  locale: string,
): string | null {
  return expense.carriedFrom
    ? `From ${formatMonthLabel(monthKeyOf(expense.carriedFrom), locale, "short")}`
    : null;
}

/** A small neutral tag on a row, e.g. "From Dec". */
export function CarriedTag({ label }: { label: string }) {
  return (
    <span className="bg-surface-muted text-ink-soft shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap">
      {label}
    </span>
  );
}
