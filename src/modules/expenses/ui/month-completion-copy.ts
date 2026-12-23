import { formatCount } from "@/shared/lib/count";
import type { CompletionPreview } from "../domain/month-completion";

/** Month names as the person reads them, e.g. "December" and "January". */
export interface MonthNames {
  month: string;
  nextMonth: string;
}

/** "2 unpaid expenses ($80.00) and 1 expected income": the parts there are, joined. */
function carriedList(parts: ReadonlyArray<string | null>): string {
  return parts.filter((part) => part !== null).join(" and ");
}

const expectedIncome = (count: number) =>
  count > 0 ? formatCount(count, "expected income", "expected incomes") : null;

/**
 * What "Complete December" will do, said before it's chosen. Completing a missed month
 * doesn't change the current month: the calendar already moved on.
 */
export function completeMonthDetail(
  names: MonthNames,
  preview: CompletionPreview,
  carriedAmount: string,
  changesCurrentMonth: boolean,
): string {
  const moving = carriedList([
    preview.carriedCount > 0
      ? `${formatCount(preview.carriedCount, "unpaid expense", "unpaid expenses")} (${carriedAmount})`
      : null,
    expectedIncome(preview.carriedIncomeCount),
  ]);
  const moves = moving
    ? `Move ${moving} to ${names.nextMonth}.`
    : "Nothing unpaid to move.";
  const stays =
    preview.unpaidBillCount > 0
      ? ` ${formatCount(preview.unpaidBillCount, "unpaid bill stays", "unpaid bills stay")} in ${names.month}.`
      : "";
  const current = changesCurrentMonth
    ? ` ${names.nextMonth} becomes your current month.`
    : "";
  return `${moves}${stays}${current}`;
}

/** Why "Complete January" is greyed out while January hasn't started. */
export function completeMonthLaterDetail(monthName: string): string {
  return `Available from ${monthName} 1.`;
}

/** What "Reopen December" will do. */
export function reopenMonthDetail(
  names: MonthNames,
  returnable: { expenseCount: number; incomeCount: number },
  changesCurrentMonth: boolean,
): string {
  const returning = carriedList([
    returnable.expenseCount > 0
      ? formatCount(
          returnable.expenseCount,
          "unpaid expense",
          "unpaid expenses",
        )
      : null,
    expectedIncome(returnable.incomeCount),
  ]);
  const returns = returning
    ? `Bring back the ${returning} moved to ${names.nextMonth}.`
    : "";
  const current = changesCurrentMonth
    ? `${names.month} becomes your current month again.`
    : "";
  return (
    [returns, current].filter(Boolean).join(" ") ||
    `${names.month} is no longer marked completed.`
  );
}

/** How many of each moved, for a toast: "2 expenses and 1 income". */
export interface MovedCounts {
  expenseCount: number;
  incomeCount: number;
}

function movedList({ expenseCount, incomeCount }: MovedCounts): string {
  return carriedList([
    expenseCount > 0 ? formatCount(expenseCount, "expense", "expenses") : null,
    incomeCount > 0 ? formatCount(incomeCount, "income", "incomes") : null,
  ]);
}

export function monthCompletedMessage(
  names: MonthNames,
  carried: MovedCounts,
): string {
  const moved = movedList(carried);
  return moved
    ? `${names.month} completed · ${moved} moved to ${names.nextMonth}`
    : `${names.month} completed`;
}

export function monthReopenedMessage(
  monthName: string,
  returned: MovedCounts,
): string {
  const moved = movedList(returned);
  return moved
    ? `${monthName} reopened · ${moved} moved back`
    : `${monthName} reopened`;
}

/** What completing the month carried, for its "Completed" note. */
export function carriedSummary(
  nextMonthName: string,
  carried: { expenseCount: number; amount: string; incomeCount: number },
): string {
  const moved = carriedList([
    carried.expenseCount > 0
      ? `${formatCount(carried.expenseCount, "unpaid expense", "unpaid expenses")} (${carried.amount})`
      : null,
    expectedIncome(carried.incomeCount),
  ]);
  return moved
    ? `${moved} moved to ${nextMonthName}.`
    : "Nothing needed moving.";
}
