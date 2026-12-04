import { connection } from "next/server";
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
} from "@/shared/config/locale";
import { getMonthProgress } from "@/modules/expenses/application/get-month-completion";
import { currentCalendarDate } from "@/shared/lib/date";
import { getDashboardSummary } from "../application/get-dashboard-summary";
import { DashboardView } from "./dashboard-view";

/**
 * The request-time part of the dashboard. It depends on the current date (and later the
 * signed-in user), so it renders per request and streams into the page's static shell.
 */
export async function DashboardContent() {
  await connection();

  // The month the person is working in, so completing a month moves the dashboard on too.
  const { workingMonth } = await getMonthProgress(
    currentCalendarDate(new Date(), DEFAULT_TIME_ZONE),
  );
  const summary = await getDashboardSummary({
    month: workingMonth,
    currency: DEFAULT_CURRENCY,
  });

  return <DashboardView summary={summary} locale={DEFAULT_LOCALE} />;
}
