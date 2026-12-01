import type { MonthKey } from "@/shared/lib/month";
import { DEFAULT_EXPENSE_FILTER, type ExpenseFilter } from "./expense-month";

export const EXPENSES_PATH = "/expenses";
export const MONTH_PARAM = "month";
export const FILTER_PARAM = "filter";

/**
 * The month and filter live in the URL, so back/forward, refresh and shared links all
 * keep the view. The default filter is left out to keep URLs short.
 */
export function expensesHref({
  month,
  filter = DEFAULT_EXPENSE_FILTER,
}: {
  month: MonthKey;
  filter?: ExpenseFilter;
}): string {
  const params = new URLSearchParams({ [MONTH_PARAM]: month });
  if (filter !== DEFAULT_EXPENSE_FILTER) {
    params.set(FILTER_PARAM, filter);
  }
  return `${EXPENSES_PATH}?${params.toString()}`;
}
