import type { CalendarDate } from "@/shared/lib/date";
import type { MonthKey } from "@/shared/lib/month";

/** One expense as the dashboard lists it. Amounts are integer minor units. */
export interface ExpensePreview {
  id: string;
  title: string;
  categoryName: string;
  date: CalendarDate;
  amountMinor: number;
  isPaid: boolean;
  isRecurring: boolean;
}

export interface SavingsGoalPreview {
  kind: "savings";
  id: string;
  name: string;
  daysLeft: number;
  savedMinor: number;
  targetMinor: number;
  requiredPerMonthMinor: number;
}

export interface CountdownGoalPreview {
  kind: "countdown";
  id: string;
  name: string;
  daysLeft: number;
  targetDate: CalendarDate;
}

export type GoalPreview = SavingsGoalPreview | CountdownGoalPreview;

export interface CategorySpend {
  categoryName: string;
  amountMinor: number;
}

/** Everything the dashboard shows for one month, already aggregated. */
export interface DashboardSummary {
  month: MonthKey;
  currency: string;
  spentMinor: number;
  /** `null` when there is no previous month to compare against. */
  previousMonthSpentMinor: number | null;
  recurringBills: { paid: number; total: number };
  savedTowardGoalsMinor: number;
  savingsGoalCount: number;
  recentExpenses: ExpensePreview[];
  goals: GoalPreview[];
  spendingByCategory: CategorySpend[];
}

export function createEmptyDashboardSummary(
  month: MonthKey,
  currency: string,
): DashboardSummary {
  return {
    month,
    currency,
    spentMinor: 0,
    previousMonthSpentMinor: null,
    recurringBills: { paid: 0, total: 0 },
    savedTowardGoalsMinor: 0,
    savingsGoalCount: 0,
    recentExpenses: [],
    goals: [],
    spendingByCategory: [],
  };
}
