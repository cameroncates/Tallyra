import { sumMinorUnits } from "@/shared/lib/money";
import { toMonthKey, type MonthKey } from "@/shared/lib/month";
import type { ExpenseCategoryId } from "./categories";
import type { Expense } from "./expense";
import { summarizeExpenses, type ExpenseMonthSummary } from "./expense-month";
import {
  instanceForMonth,
  isActiveInMonth,
  type RecurringExpense,
} from "./recurring-expense";

/** Where a month stands relative to today: spent, being spent, or still to come. */
export type YearMonthStatus = "past" | "current" | "upcoming";

export interface YearMonth {
  month: MonthKey;
  status: YearMonthStatus;
  /** Real expenses, or for an upcoming month the bills scheduled in it. */
  expenses: Expense[];
  summary: ExpenseMonthSummary;
}

export interface CategoryTotal {
  /** A category, or null for everything outside the top few, combined. */
  category: ExpenseCategoryId | null;
  totalMinor: number;
}

export interface YearSummary {
  /**
   * Months counted: the ones already spent or being spent, through the last month with
   * anything spent ahead.
   */
  monthCount: number;
  totalMinor: number;
  paidMinor: number;
  unpaidMinor: number;
  unpaidCount: number;
  /**
   * Per month since the first month with any expenses (rounded to whole minor units),
   * so months before someone started recording don't drag it down.
   */
  monthlyAverageMinor: number;
  /** Monthly bills (rent, loans, subscriptions…), as opposed to everyday spending. */
  billsMinor: number;
  everydayMinor: number;
  /** Largest first; the rest combined into a last entry with no category. */
  topCategories: CategoryTotal[];
}

export const MONTHS_IN_YEAR = 12;

/** The twelve months of `year`, January first. */
export function monthsOfYear(year: number): MonthKey[] {
  return Array.from({ length: MONTHS_IN_YEAR }, (_, index) =>
    toMonthKey(year, index + 1),
  );
}

export function yearMonthStatus(
  month: MonthKey,
  currentMonth: MonthKey,
): YearMonthStatus {
  if (month === currentMonth) {
    return "current";
  }
  return month < currentMonth ? "past" : "upcoming";
}

/** Marks an expense that is only planned: a bill's month that doesn't exist yet. */
export const PLANNED_EXPENSE_ID_PREFIX = "planned:";

export function isPlannedExpense(expense: Pick<Expense, "id">): boolean {
  return expense.id.startsWith(PLANNED_EXPENSE_ID_PREFIX);
}

/**
 * The bills scheduled for an upcoming month, worked out from the bills themselves.
 * A bill whose month already exists (even if deleted) is left out, so nothing is
 * counted twice and a deleted month doesn't come back as planned.
 */
export function plannedBillsForMonth(
  bills: readonly RecurringExpense[],
  month: MonthKey,
  hasMonth: (billId: string, month: MonthKey) => boolean,
): Expense[] {
  return bills
    .filter((bill) => isActiveInMonth(bill, month) && !hasMonth(bill.id, month))
    .map((bill) => ({
      ...instanceForMonth(bill, month),
      id: `${PLANNED_EXPENSE_ID_PREFIX}${bill.id}:${month}`,
      recurringExpenseId: bill.id,
      carriedFrom: null,
    }));
}

export function buildYearMonth(
  month: MonthKey,
  status: YearMonthStatus,
  expenses: Expense[],
): YearMonth {
  return { month, status, expenses, summary: summarizeExpenses(expenses) };
}

/**
 * Whether an expense in a month still to come is already spending: a one-off someone
 * entered ahead, or a bill paid early. Its unpaid bills are only a forecast, whether
 * planned on the fly or created by opening the month, so browsing ahead never changes
 * the totals.
 */
export function isSpentAhead(
  expense: Pick<Expense, "recurringExpenseId" | "paidOn">,
): boolean {
  return expense.recurringExpenseId === null || expense.paidOn !== null;
}

/**
 * The year's spending: every month already spent or being spent, plus what's been
 * spent ahead in the months still to come.
 */
export function summarizeYear(
  months: readonly YearMonth[],
  topCategoryCount = 5,
): YearSummary {
  const entered = months.map((month) =>
    month.status === "upcoming"
      ? month.expenses.filter(isSpentAhead)
      : month.expenses,
  );
  const lastCounted = months.findLastIndex(
    (month, index) => month.status !== "upcoming" || entered[index]!.length > 0,
  );
  const counted = entered.slice(0, lastCounted + 1);
  const firstWithExpenses = counted.findIndex((list) => list.length > 0);
  const averagedMonths =
    firstWithExpenses === -1 ? 0 : counted.length - firstWithExpenses;
  const expenses = counted.flat();
  const amounts = (list: readonly Expense[]) =>
    sumMinorUnits(list.map((expense) => expense.amountMinor));

  const totalMinor = amounts(expenses);
  const unpaid = expenses.filter((expense) => expense.paidOn === null);
  const unpaidMinor = amounts(unpaid);
  const billsMinor = amounts(
    expenses.filter((expense) => expense.recurringExpenseId !== null),
  );

  const byCategory = new Map<ExpenseCategoryId, number>();
  for (const expense of expenses) {
    byCategory.set(
      expense.category,
      sumMinorUnits([
        byCategory.get(expense.category) ?? 0,
        expense.amountMinor,
      ]),
    );
  }
  const ranked = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const topCategories: CategoryTotal[] = ranked
    .slice(0, topCategoryCount)
    .map(([category, total]) => ({ category, totalMinor: total }));
  const restMinor = sumMinorUnits(
    ranked.slice(topCategoryCount).map(([, total]) => total),
  );
  if (restMinor > 0) {
    topCategories.push({ category: null, totalMinor: restMinor });
  }

  return {
    monthCount: counted.length,
    totalMinor,
    paidMinor: totalMinor - unpaidMinor,
    unpaidMinor,
    unpaidCount: unpaid.length,
    monthlyAverageMinor:
      averagedMonths === 0 ? 0 : Math.round(totalMinor / averagedMonths),
    billsMinor,
    everydayMinor: totalMinor - billsMinor,
    topCategories,
  };
}
