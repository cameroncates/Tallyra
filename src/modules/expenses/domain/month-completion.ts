import { addMonths, type CalendarDate } from "@/shared/lib/date";
import { sumMinorUnits } from "@/shared/lib/money";
import {
  nextMonthKey,
  previousMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import {
  isIncomeCarriedOnCompletion,
  type Income,
} from "@/modules/income/domain/income";
import type { Expense } from "./expense";

/**
 * The month the person is working in: the calendar month, unless they've already
 * completed it, in which case it's the month after the last one they completed.
 */
export function currentWorkingMonth(
  calendarMonth: MonthKey,
  lastCompletedMonth: MonthKey | null,
): MonthKey {
  if (lastCompletedMonth === null) {
    return calendarMonth;
  }
  const afterCompleted = nextMonthKey(lastCompletedMonth);
  return afterCompleted > calendarMonth ? afterCompleted : calendarMonth;
}

export interface MonthProgress {
  calendarMonth: MonthKey;
  lastCompletedMonth: MonthKey | null;
}

/**
 * The month before the working one, when it was never completed: the calendar moved on
 * before the person got to it. It can still be completed, so its unpaid expenses don't
 * have to be moved by hand. Older months are left as they are.
 */
export function missedMonth(progress: MonthProgress): MonthKey | null {
  const previous = previousMonthKey(
    currentWorkingMonth(progress.calendarMonth, progress.lastCompletedMonth),
  );
  return previous === progress.lastCompletedMonth ? null : previous;
}

/**
 * The working month can be completed once it has started, so a few clicks can never
 * push the app months ahead. The missed month can be completed too.
 */
export function canCompleteMonth(
  month: MonthKey,
  progress: MonthProgress,
): boolean {
  const workingMonth = currentWorkingMonth(
    progress.calendarMonth,
    progress.lastCompletedMonth,
  );
  return (
    (month === workingMonth && month <= progress.calendarMonth) ||
    month === missedMonth(progress)
  );
}

/**
 * Only the last completed month can be reopened, and only while it would become the
 * working month again (the calendar hasn't moved past the month after it).
 */
export function canReopenMonth(
  month: MonthKey,
  progress: MonthProgress,
): boolean {
  return (
    month === progress.lastCompletedMonth &&
    nextMonthKey(month) >= progress.calendarMonth
  );
}

export type MonthAction =
  | {
      kind: "complete";
      month: MonthKey;
      available: boolean;
      /** False for the missed month: the next month is already the current one. */
      changesCurrentMonth: boolean;
    }
  | {
      kind: "reopen";
      month: MonthKey;
      /** False for a month completed after it ended: the calendar has moved on. */
      changesCurrentMonth: boolean;
    };

interface MonthActionsOptions {
  /** Whether the missed month has anything to carry over; it's only offered if so. */
  missedMonthHasCarry?: boolean;
}

/**
 * What the Month options menu offers while viewing `viewedMonth`: in the working month,
 * reopening the month before (when allowed) or completing it if it was missed, then
 * completing this one (greyed out until it starts); in the last completed month,
 * reopening it; in the missed month, completing it. Other months offer nothing.
 */
export function monthActions(
  viewedMonth: MonthKey,
  progress: MonthProgress,
  { missedMonthHasCarry = false }: MonthActionsOptions = {},
): MonthAction[] {
  const { calendarMonth, lastCompletedMonth } = progress;
  const workingMonth = currentWorkingMonth(calendarMonth, lastCompletedMonth);
  const reopen: MonthAction[] =
    lastCompletedMonth !== null && canReopenMonth(lastCompletedMonth, progress)
      ? [
          {
            kind: "reopen",
            month: lastCompletedMonth,
            changesCurrentMonth: lastCompletedMonth >= calendarMonth,
          },
        ]
      : [];
  const missed = missedMonth(progress);
  const completeMissed: MonthAction[] =
    missed !== null && missedMonthHasCarry
      ? [
          {
            kind: "complete",
            month: missed,
            available: true,
            changesCurrentMonth: false,
          },
        ]
      : [];

  if (viewedMonth === workingMonth) {
    return [
      ...reopen,
      ...completeMissed,
      {
        kind: "complete",
        month: viewedMonth,
        available: canCompleteMonth(viewedMonth, progress),
        changesCurrentMonth: true,
      },
    ];
  }
  if (viewedMonth === missed) {
    return completeMissed;
  }
  return viewedMonth === lastCompletedMonth ? reopen : [];
}

/** Unpaid one-off expenses: what completing their month carries over. */
export function isCarriedOnCompletion(expense: Expense): boolean {
  return expense.paidOn === null && expense.recurringExpenseId === null;
}

/** A carried expense keeps its day in the next month: Dec 18 → Jan 18, Jan 31 → Feb 28. */
export function carriedOverDate(date: CalendarDate): CalendarDate {
  return addMonths(date, 1);
}

export interface CompletionPreview {
  carriedCount: number;
  carriedAmountMinor: number;
  /** One-off income still expected, which moves along with the unpaid expenses. */
  carriedIncomeCount: number;
  /** Unpaid bills stay in their month; the next month has its own copy of each bill. */
  unpaidBillCount: number;
}

/** Whether completing the month would move anything at all. */
export function hasCarry(preview: CompletionPreview): boolean {
  return preview.carriedCount > 0 || preview.carriedIncomeCount > 0;
}

/** What completing a month with these expenses and this income would do. */
export function previewCompletion(
  expenses: readonly Expense[],
  incomes: readonly Income[] = [],
): CompletionPreview {
  const carried = expenses.filter(isCarriedOnCompletion);
  return {
    carriedIncomeCount: incomes.filter(isIncomeCarriedOnCompletion).length,
    carriedCount: carried.length,
    carriedAmountMinor: sumMinorUnits(
      carried.map((expense) => expense.amountMinor),
    ),
    unpaidBillCount: expenses.filter(
      (expense) =>
        expense.paidOn === null && expense.recurringExpenseId !== null,
    ).length,
  };
}
