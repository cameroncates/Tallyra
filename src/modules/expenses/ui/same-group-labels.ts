import type { DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import type { Expense } from "../domain/expense";
import { summarizeSameExpenses } from "../domain/same-expenses";

/** What a group of the same expense shows in the compact list: its total and dates. */
export interface SameGroupLabels {
  amountLabel: string;
  rangeLabel: string;
}

/**
 * Labels formatted on the server, by the entries they were formatted for. The browser's
 * Intl can differ from the server's (e.g. the spaces around a date range's dash), so the
 * list uses these while a group still holds the same entries, and formats its own only
 * after a tick changes them.
 */
export type SameGroupLabelsByEntries = Record<string, SameGroupLabels>;

export function sameGroupEntriesKey(
  expenses: readonly Pick<Expense, "id">[],
): string {
  return expenses
    .map((expense) => expense.id)
    .sort()
    .join(",");
}

export function formatSameGroup(
  expenses: readonly Pick<Expense, "amountMinor" | "date">[],
  money: MoneyFormatter,
  dates: DateFormatter,
): SameGroupLabels {
  const { totalMinor, firstDate, lastDate } = summarizeSameExpenses(expenses);
  return {
    amountLabel: money.formatShort(totalMinor),
    rangeLabel: dates.formatShortRange(firstDate, lastDate),
  };
}
