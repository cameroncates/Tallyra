import { cookies } from "next/headers";
import { connection } from "next/server";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import { isMonthKey, monthKeyOf } from "@/shared/lib/month";
import {
  firstSearchParam,
  type SearchParamValue,
} from "@/shared/lib/search-params";
import { getExpenseMonth } from "../application/get-expense-month";
import { getExpenseSuggestions } from "../application/get-expense-suggestions";
import { parseExpenseFilter } from "../domain/expense-month";
import { EXPENSE_VIEW_COOKIE, parseExpenseView } from "../domain/expense-view";
import { FILTER_PARAM, MONTH_PARAM } from "../domain/routes";
import { ExpenseMonthView } from "./expense-month-view";

interface ExpenseMonthProps {
  searchParams: Promise<Record<string, SearchParamValue>>;
}

/**
 * The request-time part of the Expenses page (it reads the URL, the session and today's
 * date), so it streams in behind a Suspense boundary while the page header shows at once.
 * An invalid `?month=` falls back to the current month instead of erroring.
 */
export async function ExpenseMonth({ searchParams }: ExpenseMonthProps) {
  const params = await searchParams;
  // Today's date must be read per request, never frozen into a prerendered page.
  await connection();
  const today = currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
  const currentMonth = monthKeyOf(today);
  const requestedMonth = firstSearchParam(params[MONTH_PARAM]);
  const month = isMonthKey(requestedMonth) ? requestedMonth : currentMonth;

  // Independent reads, so they run side by side.
  const [data, suggestions, cookieStore] = await Promise.all([
    getExpenseMonth(month),
    getExpenseSuggestions(),
    cookies(),
  ]);

  return (
    <ExpenseMonthView
      data={data}
      suggestions={suggestions}
      view={parseExpenseView(cookieStore.get(EXPENSE_VIEW_COOKIE)?.value)}
      filter={parseExpenseFilter(firstSearchParam(params[FILTER_PARAM]))}
      today={today}
      currentMonth={currentMonth}
      locale={DEFAULT_LOCALE}
    />
  );
}
