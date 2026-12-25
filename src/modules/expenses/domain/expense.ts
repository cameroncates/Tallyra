import type { CalendarDate } from "@/shared/lib/date";
import type { MonthKey } from "@/shared/lib/month";
import type { ExpenseCategoryId } from "./categories";

/** One expense in one month: a one-off purchase, or a month's instance of a recurring bill. */
export interface Expense {
  id: string;
  name: string;
  category: ExpenseCategoryId;
  /** Positive integer in the user's currency's minor units. */
  amountMinor: number;
  /** When it was spent, or when the bill is due. Completing a month never changes it. */
  date: CalendarDate;
  /** The month it counts in: its date's, or a later one once completing a month carried it over unpaid. */
  month: MonthKey;
  /** Null while unpaid. */
  paidOn: CalendarDate | null;
  note: string | null;
  /** Set when this is a month's instance of a recurring bill. */
  recurringExpenseId: string | null;
}

/** What's needed to record a one-off expense; it counts in its date's month. */
export type NewExpense = Omit<Expense, "id" | "recurringExpenseId" | "month">;
