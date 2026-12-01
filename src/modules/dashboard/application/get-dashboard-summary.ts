import type { MonthKey } from "@/shared/lib/month";
import {
  createEmptyDashboardSummary,
  type DashboardSummary,
} from "../domain/dashboard-summary";

interface GetDashboardSummaryInput {
  month: MonthKey;
  currency: string;
}

/**
 * The single entry point for dashboard data.
 * The Expenses and Goals modules don't exist yet, so there is nothing to aggregate and the
 * summary is genuinely empty. When they land, they are queried here and the UI stays unchanged.
 */
export async function getDashboardSummary({
  month,
  currency,
}: GetDashboardSummaryInput): Promise<DashboardSummary> {
  return createEmptyDashboardSummary(month, currency);
}
