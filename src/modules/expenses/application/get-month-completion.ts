import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate, type CalendarDate } from "@/shared/lib/date";
import { monthKeyOf, type MonthKey } from "@/shared/lib/month";
import { listIncomesForMonth } from "@/modules/income/data/income-repository";
import { listExpensesForMonth } from "../data/expense-repository";
import {
  findLastCompletedMonth,
  findMonthCompletion,
} from "../data/month-completion-repository";
import {
  currentWorkingMonth,
  previewCompletion,
  type CompletionPreview,
  type MonthProgress,
} from "../domain/month-completion";

export interface MonthProgressView extends MonthProgress {
  /** The month the person is working in; the Expenses page opens on it. */
  workingMonth: MonthKey;
}

/** Where the signed-in person is: the calendar month and the months they've completed. */
export async function getMonthProgress(
  today: CalendarDate,
): Promise<MonthProgressView> {
  const user = await getCurrentUser();
  const lastCompletedMonth = await findLastCompletedMonth(user.id);
  const calendarMonth = monthKeyOf(today);

  return {
    calendarMonth,
    lastCompletedMonth,
    workingMonth: currentWorkingMonth(calendarMonth, lastCompletedMonth),
  };
}

export interface MonthCompletionSummary {
  completedOn: CalendarDate;
  carriedCount: number;
  carriedAmountMinor: number;
  /** Carried expenses still unpaid: what reopening would move back. */
  returnableCount: number;
  carriedIncomeCount: number;
  /** Carried income still not received: what reopening would move back. */
  returnableIncomeCount: number;
}

/** How one of the signed-in person's months was completed, or null if it wasn't. */
export async function getMonthCompletion(
  month: MonthKey,
): Promise<MonthCompletionSummary | null> {
  const user = await getCurrentUser();
  const record = await findMonthCompletion(user.id, month);
  if (!record) {
    return null;
  }

  return {
    completedOn: currentCalendarDate(record.completedAt, DEFAULT_TIME_ZONE),
    carriedCount: record.carriedCount,
    carriedAmountMinor: record.carriedAmountMinor,
    returnableCount: record.returnableCount,
    carriedIncomeCount: record.carriedIncomeCount,
    returnableIncomeCount: record.returnableIncomeCount,
  };
}

/**
 * What completing one of the signed-in person's months would do, for a month other
 * than the one on screen (the missed month). Reading it never fills in any bills.
 */
export async function getCompletionPreview(
  month: MonthKey,
): Promise<CompletionPreview> {
  const user = await getCurrentUser();
  const [expenses, incomes] = await Promise.all([
    listExpensesForMonth(user.id, month),
    listIncomesForMonth(user.id, month),
  ]);
  return previewCompletion(expenses, incomes);
}
