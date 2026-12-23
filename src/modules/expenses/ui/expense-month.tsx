import { cookies } from "next/headers";
import {
  getLendingMonth,
  getLoanPeople,
} from "@/modules/lending/application/get-lending-month";
import { connection } from "next/server";
import {
  getIncomeMonth,
  getIncomeSuggestions,
} from "@/modules/income/application/get-income-month";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import { isMonthKey } from "@/shared/lib/month";
import {
  firstSearchParam,
  type SearchParamValue,
} from "@/shared/lib/search-params";
import { getExpenseMonth } from "../application/get-expense-month";
import { getExpenseSuggestions } from "../application/get-expense-suggestions";
import {
  getCompletionPreview,
  getMonthCompletion,
  getMonthProgress,
} from "../application/get-month-completion";
import { parseExpenseFilter } from "../domain/expense-month";
import { missedMonth } from "../domain/month-completion";
import { EXPENSE_VIEW_COOKIE, parseExpenseView } from "../domain/expense-view";
import { FILTER_PARAM, MONTH_PARAM } from "../domain/routes";
import { ExpenseMonthView } from "./expense-month-view";

interface ExpenseMonthProps {
  searchParams: Promise<Record<string, SearchParamValue>>;
}

/**
 * The request-time part of the Expenses page (it reads the URL, the session and today's
 * date), so it streams in behind a Suspense boundary while the page header shows at once.
 * Without a valid `?month=` it opens the month the person is working in, which is past
 * the calendar month once they've completed it.
 */
export async function ExpenseMonth({ searchParams }: ExpenseMonthProps) {
  const params = await searchParams;
  // Today's date must be read per request, never frozen into a prerendered page.
  await connection();
  const today = currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
  const progress = await getMonthProgress(today);
  const requestedMonth = firstSearchParam(params[MONTH_PARAM]);
  const month = isMonthKey(requestedMonth)
    ? requestedMonth
    : progress.workingMonth;
  const { lastCompletedMonth } = progress;
  const missed = missedMonth(progress);

  // Independent reads, so they run side by side.
  const [
    data,
    suggestions,
    cookieStore,
    completion,
    lastCompletion,
    missedMonthPreview,
    lending,
    loanPeople,
    income,
    incomeSuggestions,
  ] = await Promise.all([
    getExpenseMonth(month),
    getExpenseSuggestions(),
    cookies(),
    getMonthCompletion(month),
    lastCompletedMonth && lastCompletedMonth !== month
      ? getMonthCompletion(lastCompletedMonth)
      : null,
    missed ? getCompletionPreview(missed) : null,
    getLendingMonth(month, today),
    getLoanPeople(),
    getIncomeMonth(month),
    getIncomeSuggestions(),
  ]);

  return (
    <ExpenseMonthView
      data={data}
      suggestions={suggestions}
      view={parseExpenseView(cookieStore.get(EXPENSE_VIEW_COOKIE)?.value)}
      filter={parseExpenseFilter(firstSearchParam(params[FILTER_PARAM]))}
      today={today}
      progress={progress}
      completion={completion}
      lastCompletion={
        lastCompletedMonth === month ? completion : lastCompletion
      }
      missedMonthPreview={missedMonthPreview}
      lending={lending}
      loanPeople={loanPeople}
      income={income}
      incomeSuggestions={incomeSuggestions}
      locale={DEFAULT_LOCALE}
    />
  );
}
