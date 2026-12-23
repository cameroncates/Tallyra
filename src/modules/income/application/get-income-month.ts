import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import type { MonthKey } from "@/shared/lib/month";
import {
  ensureRecurringIncomesForMonth,
  listIncomesForMonth,
  listRecentIncomesForSuggestions,
} from "../data/income-repository";
import { incomeMonth, type IncomeMonth } from "../domain/income-month";
import {
  toIncomeSuggestions,
  type IncomeSuggestion,
} from "../domain/income-suggestions";

/**
 * The signed-in person's income for one month. Recurring income is filled in first, so
 * a new month already expects the salary the first time it's opened.
 */
export async function getIncomeMonth(month: MonthKey): Promise<IncomeMonth> {
  const user = await getCurrentUser();
  await ensureRecurringIncomesForMonth(user.id, month);
  return incomeMonth(await listIncomesForMonth(user.id, month));
}

/** Sources of income used before, offered as one-tap names on a new entry. */
export async function getIncomeSuggestions(): Promise<IncomeSuggestion[]> {
  const user = await getCurrentUser();
  return toIncomeSuggestions(await listRecentIncomesForSuggestions(user.id));
}
