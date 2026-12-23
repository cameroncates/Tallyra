import { daysBetween, type CalendarDate } from "@/shared/lib/date";
import { sumMinorUnits } from "@/shared/lib/money";
import { firstDayOfMonth, monthKeyOf, type MonthKey } from "@/shared/lib/month";
import type { Expense } from "./expense";

export interface ExpenseMonthSummary {
  /** Everything in the month, paid or not. */
  totalMinor: number;
  paidMinor: number;
  /** Unpaid so far; always `totalMinor - paidMinor`. */
  dueMinor: number;
  unpaidCount: number;
  recurringCount: number;
  recurringPaidCount: number;
}

const isPaid = (expense: Expense) => expense.paidOn !== null;
const isRecurring = (expense: Expense) => expense.recurringExpenseId !== null;

export function summarizeExpenses(
  expenses: readonly Expense[],
): ExpenseMonthSummary {
  const paid = expenses.filter(isPaid);
  const unpaid = expenses.filter((expense) => !isPaid(expense));
  const recurring = expenses.filter(isRecurring);

  return {
    totalMinor: sumMinorUnits(expenses.map((expense) => expense.amountMinor)),
    paidMinor: sumMinorUnits(paid.map((expense) => expense.amountMinor)),
    dueMinor: sumMinorUnits(unpaid.map((expense) => expense.amountMinor)),
    unpaidCount: unpaid.length,
    recurringCount: recurring.length,
    recurringPaidCount: recurring.filter(isPaid).length,
  };
}

/** "lent" shows only the Lent card: loans aren't expenses, so no expense matches it. */
export const EXPENSE_FILTERS = ["all", "unpaid", "recurring", "lent"] as const;
export type ExpenseFilter = (typeof EXPENSE_FILTERS)[number];
export const DEFAULT_EXPENSE_FILTER: ExpenseFilter = "all";

export function parseExpenseFilter(value: unknown): ExpenseFilter {
  return (
    EXPENSE_FILTERS.find((filter) => filter === value) ?? DEFAULT_EXPENSE_FILTER
  );
}

/** Whether a filter can include paid expenses, so a list knows to offer a place for them. */
export function showsPaidExpenses(filter: ExpenseFilter): boolean {
  return filter !== "unpaid";
}

export function filterExpenses(
  expenses: readonly Expense[],
  filter: ExpenseFilter,
): Expense[] {
  switch (filter) {
    case "unpaid":
      return expenses.filter((expense) => !isPaid(expense));
    case "recurring":
      return expenses.filter(isRecurring);
    case "lent":
      return [];
    case "all":
      return [...expenses];
  }
}

export interface ExpenseGroups {
  /** Unpaid, soonest due first. */
  due: Expense[];
  /** Paid, in date order. */
  paid: Expense[];
}

const byDateThenName = (a: Expense, b: Expense) =>
  a.date.localeCompare(b.date) || a.name.localeCompare(b.name);

export function groupExpenses(expenses: readonly Expense[]): ExpenseGroups {
  return {
    due: expenses.filter((expense) => !isPaid(expense)).sort(byDateThenName),
    paid: expenses.filter(isPaid).sort(byDateThenName),
  };
}

/** The due date has passed, whether or not the expense is paid. */
export function isPastDue(expense: Expense, today: CalendarDate): boolean {
  return expense.date < today;
}

/** An unpaid expense whose due date has passed. */
export function isOverdue(expense: Expense, today: CalendarDate): boolean {
  return !isPaid(expense) && isPastDue(expense, today);
}

/** Where an expense stands today, as its row shows it. */
export type ExpenseStatus =
  | { kind: "overdue" }
  | { kind: "due"; daysLeft: number }
  /** On time or early; `paidOn` only when it differs from the due date (early). */
  | { kind: "paid"; paidOn: CalendarDate | null }
  /** Paid after its due date: settled, but worth knowing. */
  | { kind: "paidLate"; paidOn: CalendarDate };

export function expenseStatus(
  expense: Expense,
  today: CalendarDate,
): ExpenseStatus {
  const { paidOn, date } = expense;
  if (paidOn !== null) {
    if (paidOn > date) {
      return { kind: "paidLate", paidOn };
    }
    return { kind: "paid", paidOn: paidOn === date ? null : paidOn };
  }
  return isPastDue(expense, today)
    ? { kind: "overdue" }
    : { kind: "due", daysLeft: daysBetween(today, date) };
}

/** The date a new expense starts with: today when viewing this month, else the month's first day. */
export function defaultExpenseDate(
  month: MonthKey,
  today: CalendarDate,
): CalendarDate {
  return monthKeyOf(today) === month ? today : firstDayOfMonth(month);
}
