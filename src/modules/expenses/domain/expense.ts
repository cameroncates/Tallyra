import type { CalendarDate } from "@/shared/lib/date";
import type { ExpenseCategoryId } from "./categories";

/** One expense in one month: a one-off purchase, or a month's instance of a recurring bill. */
export interface Expense {
  id: string;
  name: string;
  category: ExpenseCategoryId;
  /** Positive integer in the user's currency's minor units. */
  amountMinor: number;
  /** When it was spent, or when the bill is due. */
  date: CalendarDate;
  /** Null while unpaid. */
  paidOn: CalendarDate | null;
  note: string | null;
  /** Set when this is a month's instance of a recurring bill. */
  recurringExpenseId: string | null;
  /** Set when completing a month carried this expense over: its date before the move. */
  carriedFrom: CalendarDate | null;
}

/** What's needed to record a one-off expense. */
export type NewExpense = Omit<
  Expense,
  "id" | "recurringExpenseId" | "carriedFrom"
>;
