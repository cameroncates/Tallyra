import { createDateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, previousMonthKey } from "@/shared/lib/month";
import type { DashboardSummary } from "../domain/dashboard-summary";
import { CategoryBreakdown } from "./category-breakdown";
import { GoalsOverview } from "./goals-overview";
import { MonthExpenses } from "./month-expenses";
import { SummaryCards } from "./summary-cards";

interface DashboardViewProps {
  summary: DashboardSummary;
  locale: string;
}

/** Pure presentation of a summary. Formatters are built once here and shared by every section. */
export function DashboardView({ summary, locale }: DashboardViewProps) {
  const money = createMoneyFormatter(summary.currency, locale);
  const dates = createDateFormatter(locale);

  return (
    <div className="flex flex-col gap-7">
      <p className="text-muted -mt-4 text-sm font-semibold tracking-wide uppercase">
        {formatMonthLabel(summary.month, locale)}
      </p>

      <SummaryCards
        summary={summary}
        money={money}
        previousMonthName={formatMonthLabel(
          previousMonthKey(summary.month),
          locale,
          "monthOnly",
        )}
      />

      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[3_1_480px]">
          <MonthExpenses
            expenses={summary.recentExpenses}
            money={money}
            dates={dates}
          />
        </div>
        <div className="flex min-w-0 flex-[2_1_320px] flex-col gap-6">
          <GoalsOverview goals={summary.goals} money={money} />
          <CategoryBreakdown
            categories={summary.spendingByCategory}
            money={money}
          />
        </div>
      </div>
    </div>
  );
}
