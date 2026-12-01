import {
  createEmptyDashboardSummary,
  type CountdownGoalPreview,
  type DashboardSummary,
  type ExpensePreview,
  type SavingsGoalPreview,
} from "../domain/dashboard-summary";

export function makeExpensePreview(
  overrides: Partial<ExpensePreview> = {},
): ExpensePreview {
  return {
    id: "expense-rent",
    title: "Rent",
    categoryName: "Housing",
    date: "2026-12-01",
    amountMinor: 145000,
    isPaid: true,
    isRecurring: true,
    ...overrides,
  };
}

export function makeSavingsGoalPreview(
  overrides: Partial<SavingsGoalPreview> = {},
): SavingsGoalPreview {
  return {
    kind: "savings",
    id: "goal-car",
    name: "New car",
    daysLeft: 395,
    savedMinor: 1260000,
    targetMinor: 3000000,
    requiredPerMonthMinor: 133900,
    ...overrides,
  };
}

export function makeCountdownGoalPreview(
  overrides: Partial<CountdownGoalPreview> = {},
): CountdownGoalPreview {
  return {
    kind: "countdown",
    id: "goal-japan",
    name: "Trip to Japan",
    daysLeft: 104,
    targetDate: "2027-03-15",
    ...overrides,
  };
}

export function makeDashboardSummary(
  overrides: Partial<DashboardSummary> = {},
): DashboardSummary {
  return {
    ...createEmptyDashboardSummary("2026-12", "USD"),
    ...overrides,
  };
}
