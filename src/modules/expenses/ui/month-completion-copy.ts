import { formatCount } from "@/shared/lib/count";
import type { CompletionPreview } from "../domain/month-completion";

/** Month names as the person reads them, e.g. "December" and "January". */
export interface MonthNames {
  month: string;
  nextMonth: string;
}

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
  const moves =
    preview.carriedCount > 0
      ? `Move ${formatCount(preview.carriedCount, "unpaid expense", "unpaid expenses")} (${carriedAmount}) to ${names.nextMonth}.`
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
  returnableCount: number,
  changesCurrentMonth: boolean,
): string {
  const returns =
    returnableCount > 0
      ? `Bring back the ${formatCount(returnableCount, "unpaid expense", "unpaid expenses")} moved to ${names.nextMonth}.`
      : "";
  const current = changesCurrentMonth
    ? `${names.month} becomes your current month again.`
    : "";
  return (
    [returns, current].filter(Boolean).join(" ") ||
    `${names.month} is no longer marked completed.`
  );
}

export function monthCompletedMessage(
  names: MonthNames,
  carriedCount: number,
): string {
  return carriedCount > 0
    ? `${names.month} completed · ${formatCount(carriedCount, "expense", "expenses")} moved to ${names.nextMonth}`
    : `${names.month} completed`;
}

export function monthReopenedMessage(
  monthName: string,
  returnedCount: number,
): string {
  return returnedCount > 0
    ? `${monthName} reopened · ${formatCount(returnedCount, "expense", "expenses")} moved back`
    : `${monthName} reopened`;
}

/** What completing the month carried, for its "Completed" note. */
export function carriedSummary(
  nextMonthName: string,
  carriedCount: number,
  carriedAmount: string,
): string {
  return carriedCount > 0
    ? `${formatCount(carriedCount, "unpaid expense", "unpaid expenses")} (${carriedAmount}) moved to ${nextMonthName}.`
    : "Nothing needed moving.";
}
