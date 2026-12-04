import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { monthKeyOf, type MonthKey } from "@/shared/lib/month";
import { listExpensesBetweenMonths } from "../data/expense-repository";
import {
  billMonthKey,
  ensureRecurringExpensesForMonths,
  listExistingBillMonths,
  listRecurringExpenses,
} from "../data/recurring-expense-repository";
import type { Expense } from "../domain/expense";
import {
  buildYearMonth,
  monthsOfYear,
  plannedBillsForMonth,
  summarizeYear,
  yearMonthStatus,
  type YearMonth,
  type YearSummary,
} from "../domain/expense-year";

export interface ExpenseYear {
  year: number;
  /** Every amount below is in this currency. */
  currency: string;
  /** The working month: the calendar month, or the one after the last completed. */
  currentMonth: MonthKey;
  /** January to December. */
  months: YearMonth[];
  summary: YearSummary;
}

/**
 * The signed-in person's year, month by month, as of their working month (`currentMonth`).
 * Months already reached get their bills filled in first, exactly as opening each month
 * would, so nothing is missing from the totals. Months still to come show the bills scheduled in them, worked out
 * on the fly: looking ahead never writes anything.
 */
export async function getExpenseYear(
  year: number,
  currentMonth: MonthKey,
): Promise<ExpenseYear> {
  const user = await getCurrentUser();
  const months = monthsOfYear(year);
  const reached = months.filter((month) => month <= currentMonth);
  const upcoming = months.filter((month) => month > currentMonth);

  await ensureRecurringExpensesForMonths(user.id, reached);

  const [expenses, bills, existingBillMonths] = await Promise.all([
    listExpensesBetweenMonths(user.id, months[0]!, months[months.length - 1]!),
    upcoming.length > 0 ? listRecurringExpenses(user.id) : [],
    upcoming.length > 0
      ? listExistingBillMonths(
          user.id,
          upcoming[0]!,
          upcoming[upcoming.length - 1]!,
        )
      : new Set<string>(),
  ]);

  const byMonth = new Map<MonthKey, Expense[]>();
  for (const expense of expenses) {
    const month = monthKeyOf(expense.date);
    byMonth.set(month, [...(byMonth.get(month) ?? []), expense]);
  }

  const yearMonths = months.map((month) => {
    const status = yearMonthStatus(month, currentMonth);
    const actual = byMonth.get(month) ?? [];
    const planned =
      status === "upcoming"
        ? plannedBillsForMonth(bills, month, (billId, billMonth) =>
            existingBillMonths.has(billMonthKey(billId, billMonth)),
          )
        : [];
    return buildYearMonth(month, status, [...actual, ...planned]);
  });

  return {
    year,
    currency: user.currency,
    currentMonth,
    months: yearMonths,
    summary: summarizeYear(yearMonths),
  };
}
