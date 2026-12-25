import "server-only";
import type {
  Expense as ExpenseRow,
  RecurringExpense as RecurringExpenseRow,
} from "@/generated/prisma/client";
import { toCalendarDate, toUtcDate } from "@/shared/lib/date";
import { firstDayOfMonth, monthKeyOf, type MonthKey } from "@/shared/lib/month";
import type { Expense, NewExpense } from "../domain/expense";
import type { RecurringExpense } from "../domain/recurring-expense";

/** BigInt column → number, refusing anything that wouldn't be exact. */
export function toAmountMinor(value: bigint): number {
  const amountMinor = Number(value);
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(
      `Stored amount ${value} exceeds the safe integer range`,
    );
  }
  return amountMinor;
}

/** A month as stored: its first day, in a Postgres `date` column. */
export function toMonthColumn(month: MonthKey): Date {
  return toUtcDate(firstDayOfMonth(month));
}

export function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    name: row.name,
    // The Prisma enum and the domain ids are the same set; the compiler checks it here
    // and when writing, so adding a category to only one side fails the build.
    category: row.category,
    amountMinor: toAmountMinor(row.amountMinor),
    date: toCalendarDate(row.date),
    paidOn: row.paidOn ? toCalendarDate(row.paidOn) : null,
    note: row.note,
    recurringExpenseId: row.recurringExpenseId,
    month: monthKeyOf(toCalendarDate(row.month)),
  };
}

/** The columns of a new expense, ready to write. It counts in its date's month. */
export function expenseColumns(expense: NewExpense) {
  return {
    name: expense.name,
    category: expense.category,
    amountMinor: BigInt(expense.amountMinor),
    date: toUtcDate(expense.date),
    month: toMonthColumn(monthKeyOf(expense.date)),
    paidOn: expense.paidOn ? toUtcDate(expense.paidOn) : null,
    note: expense.note,
  };
}

export function toRecurringExpense(row: RecurringExpenseRow): RecurringExpense {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    amountMinor: toAmountMinor(row.amountMinor),
    dayOfMonth: row.dayOfMonth,
    startsIn: monthKeyOf(toCalendarDate(row.startsOn)),
    endsIn: row.endsOn ? monthKeyOf(toCalendarDate(row.endsOn)) : null,
    note: row.note,
  };
}
