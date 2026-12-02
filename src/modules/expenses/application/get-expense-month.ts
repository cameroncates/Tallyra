import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import type { MonthKey } from "@/shared/lib/month";
import { listExpensesForMonth } from "../data/expense-repository";
import { ensureRecurringExpensesForMonth } from "../data/recurring-expense-repository";
import type { Expense } from "../domain/expense";

export interface ExpenseMonth {
  month: MonthKey;
  /** Every amount below is in this currency. */
  currency: string;
  expenses: Expense[];
}

/**
 * The signed-in person's expenses for one month. Their monthly bills are filled in
 * first, so a new month already holds its bills the first time it's opened.
 */
export async function getExpenseMonth(month: MonthKey): Promise<ExpenseMonth> {
  const user = await getCurrentUser();
  await ensureRecurringExpensesForMonth(user.id, month);
  const expenses = await listExpensesForMonth(user.id, month);

  return { month, currency: user.currency, expenses };
}
