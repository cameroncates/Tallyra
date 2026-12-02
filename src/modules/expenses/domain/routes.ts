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

export const EXPENSES_YEAR_PATH = "/expenses/year";
export const YEAR_PARAM = "year";
/** The month the year view was opened from, so closing it goes back there. */
export const FROM_PARAM = "from";

const EARLIEST_YEAR = 1900;
const LATEST_YEAR = 2999;

/** A year from the URL, or null when it's missing or not a sensible year. */
export function parseYearParam(value: unknown): number | null {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) {
    return null;
  }
  const year = Number(value);
  return year >= EARLIEST_YEAR && year <= LATEST_YEAR ? year : null;
}

export function expensesYearHref({
  year,
  from,
}: {
  year: number;
  from?: MonthKey;
}): string {
  const params = new URLSearchParams({ [YEAR_PARAM]: String(year) });
  if (from) {
    params.set(FROM_PARAM, from);
  }
  return `${EXPENSES_YEAR_PATH}?${params.toString()}`;
}
