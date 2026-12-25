import { dueDateInMonth } from "@/modules/expenses/domain/recurring-expense";
import { daysBetween, type CalendarDate } from "@/shared/lib/date";
import type { MonthKey } from "@/shared/lib/month";

/** Money that came in, or is expected, in one month: a one-off or a month of a recurring income. */
export interface Income {
  id: string;
  /** Where it comes from, e.g. "Salary". */
  name: string;
  /** Positive integer in the user's currency's minor units. */
  amountMinor: number;
  /** When it's expected, or came in. Completing a month never changes it. */
  date: CalendarDate;
  /** The month it counts in: its date's, or a later one once completing a month carried it over. */
  month: MonthKey;
  /** Null while it's still expected. */
  receivedOn: CalendarDate | null;
  note: string | null;
  /** Set when this is a month of a recurring income. */
  recurringIncomeId: string | null;
}

/** What's needed to record one month's income; it counts in its date's month. */
export type NewIncome = Omit<Income, "id" | "recurringIncomeId" | "month">;

/** Income set up once, such as a salary; each month it covers gets its own entry. */
export interface RecurringIncome {
  id: string;
  name: string;
  amountMinor: number;
  /** 1–31; in shorter months it falls on the month's last day. */
  dayOfMonth: number;
  startsIn: MonthKey;
  /** The last month it applies to; null while ongoing. */
  endsIn: MonthKey | null;
  note: string | null;
}

export type NewRecurringIncome = Omit<RecurringIncome, "id">;

/** A new month of a recurring income: expected on its day, not received yet. */
export function incomeForMonth(
  source: Pick<RecurringIncome, "name" | "amountMinor" | "dayOfMonth" | "note">,
  month: MonthKey,
): NewIncome {
  return {
    name: source.name,
    amountMinor: source.amountMinor,
    date: dueDateInMonth(source.dayOfMonth, month),
    receivedOn: null,
    note: source.note,
  };
}

/** Where an income stands today, as its row shows it. */
export type IncomeStatus =
  /** `receivedOn` only when it came on another day than expected. */
  | { kind: "received"; receivedOn: CalendarDate | null }
  | { kind: "expected"; daysLeft: number }
  /** Still not in, after the day it was expected. */
  | { kind: "late" };

export function incomeStatus(
  income: Pick<Income, "date" | "receivedOn">,
  today: CalendarDate,
): IncomeStatus {
  const { date, receivedOn } = income;
  if (receivedOn !== null) {
    return {
      kind: "received",
      receivedOn: receivedOn === date ? null : receivedOn,
    };
  }
  return date < today
    ? { kind: "late" }
    : { kind: "expected", daysLeft: daysBetween(today, date) };
}

/**
 * One-off income that hasn't come in: what completing its month carries over, like an
 * unpaid one-off expense. A recurring income's missed month stays put; the next month
 * already expects its own.
 */
export function isIncomeCarriedOnCompletion(
  income: Pick<Income, "receivedOn" | "recurringIncomeId">,
): boolean {
  return income.receivedOn === null && income.recurringIncomeId === null;
}
