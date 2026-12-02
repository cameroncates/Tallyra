import { connection } from "next/server";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import { isMonthKey, monthKeyOf, parseMonthKey } from "@/shared/lib/month";
import {
  firstSearchParam,
  type SearchParamValue,
} from "@/shared/lib/search-params";
import { getExpenseYear } from "../../application/get-expense-year";
import { FROM_PARAM, parseYearParam, YEAR_PARAM } from "../../domain/routes";
import { ExpenseYearView } from "./expense-year-view";

interface ExpenseYearProps {
  searchParams: Promise<Record<string, SearchParamValue>>;
}

/**
 * The request-time part of the year view (URL, session and today's date). A missing
 * or invalid `?year=` shows the current year instead of an error.
 */
export async function ExpenseYear({ searchParams }: ExpenseYearProps) {
  const params = await searchParams;
  // Today's date must be read per request, never frozen into a prerendered page.
  await connection();
  const today = currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
  const year =
    parseYearParam(firstSearchParam(params[YEAR_PARAM])) ??
    parseMonthKey(monthKeyOf(today)).year;
  const from = firstSearchParam(params[FROM_PARAM]);

  const data = await getExpenseYear(year, today);

  return (
    <ExpenseYearView
      data={data}
      today={today}
      from={isMonthKey(from) ? from : null}
      locale={DEFAULT_LOCALE}
    />
  );
}
