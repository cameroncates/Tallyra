import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import type { MonthKey } from "@/shared/lib/month";
import { listExpensesForMonth } from "../data/expense-repository";
import type { Expense } from "../domain/expense";

export interface ExpenseMonth {
  month: MonthKey;
  /** Every amount below is in this currency. */
  currency: string;
  expenses: Expense[];
}

/** The signed-in person's expenses for one month. */
export async function getExpenseMonth(month: MonthKey): Promise<ExpenseMonth> {
  const user = await getCurrentUser();
  const expenses = await listExpensesForMonth(user.id, month);

  return { month, currency: user.currency, expenses };
}
