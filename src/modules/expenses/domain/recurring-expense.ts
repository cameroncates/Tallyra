import {
  addDays,
  formatOrdinalDay,
  toUtcDate,
  type CalendarDate,
} from "@/shared/lib/date";
import {
  firstDayOfMonth,
  formatMonthLabel,
  monthKeyOf,
  nextMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import type { ExpenseCategoryId } from "./categories";
import type { NewExpense } from "./expense";

/** A monthly bill set up once; each month it covers gets its own expense. */
export interface RecurringExpense {
  id: string;
  name: string;
  category: ExpenseCategoryId;
  amountMinor: number;
  /** 1–31; in shorter months the bill falls on the month's last day. */
  dayOfMonth: number;
  startsIn: MonthKey;
  /** The last month it applies to; null while ongoing. */
  endsIn: MonthKey | null;
  note: string | null;
}

export type NewRecurringExpense = Omit<RecurringExpense, "id">;

/** Which months of a bill an edit or a delete applies to. */
export const RECURRING_SCOPES = ["thisMonth", "futureMonths"] as const;
export type RecurringScope = (typeof RECURRING_SCOPES)[number];

export function isActiveInMonth(
  bill: Pick<RecurringExpense, "startsIn" | "endsIn">,
  month: MonthKey,
): boolean {
  return (
    bill.startsIn <= month && (bill.endsIn === null || month <= bill.endsIn)
  );
}

/** The day of the month a date falls on (1–31). */
export function dayOfMonthOf(date: CalendarDate): number {
  return toUtcDate(date).getUTCDate();
}

/** The bill's due date in `month`, clamped to the month's last day (31st → Feb 28). */
export function dueDateInMonth(
  dayOfMonth: number,
  month: MonthKey,
): CalendarDate {
  const lastDayOfMonth = addDays(firstDayOfMonth(nextMonthKey(month)), -1);
  const day = Math.min(dayOfMonth, dayOfMonthOf(lastDayOfMonth));
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** A new month of a bill: due on its day and not yet paid. */
export function instanceForMonth(
  bill: Pick<
    RecurringExpense,
    "name" | "category" | "amountMinor" | "dayOfMonth" | "note"
  >,
  month: MonthKey,
): NewExpense {
  return {
    name: bill.name,
    category: bill.category,
    amountMinor: bill.amountMinor,
    date: dueDateInMonth(bill.dayOfMonth, month),
    paidOn: null,
    note: bill.note,
  };
}

/**
 * How a bill created from an expense on `date` repeats, in words:
 * "Every month on the 13th, from December 2026."
 */
export function describeMonthlySchedule(
  date: CalendarDate,
  locale: string,
): string {
  const day = dayOfMonthOf(date);
  const lastDayNote = day > 28 ? " (or the last day of shorter months)" : "";
  return `Every month on the ${formatOrdinalDay(day)}${lastDayNote}, from ${formatMonthLabel(monthKeyOf(date), locale)}.`;
}
