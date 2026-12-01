import { ArrowDown, ArrowUp } from "lucide-react";
import type { MoneyFormatter } from "@/shared/lib/money";
import { ProgressBar } from "@/shared/ui/progress-bar";
import {
  calculatePercent,
  calculateSpendingChange,
  type SpendingChange,
} from "../domain/calculations";
import type { DashboardSummary } from "../domain/dashboard-summary";
import { StatCard } from "./stat-card";

const HINT_CLASS_NAME = "text-muted text-sm";

function SpendingChangeBadge({
  change,
  previousMonthName,
}: {
  change: SpendingChange;
  previousMonthName: string;
}) {
  if (change.direction === "same") {
    return <span className={HINT_CLASS_NAME}>Same as {previousMonthName}</span>;
  }

  const isLess = change.direction === "less";
  const Icon = isLess ? ArrowDown : ArrowUp;

  return (
    <span
      className={`inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[13px] font-semibold ${
        isLess
          ? "bg-accent-soft text-accent"
          : "bg-attention-soft text-attention"
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {change.percent}% {change.direction} than {previousMonthName}
    </span>
  );
}

interface SummaryCardsProps {
  summary: DashboardSummary;
  money: MoneyFormatter;
  previousMonthName: string;
}

export function SummaryCards({
  summary,
  money,
  previousMonthName,
}: SummaryCardsProps) {
  const change = calculateSpendingChange(
    summary.spentMinor,
    summary.previousMonthSpentMinor,
  );
  const { paid, total } = summary.recurringBills;

  return (
    <section
      aria-label="Monthly summary"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      <StatCard
        label="Spent this month"
        value={money.format(summary.spentMinor)}
      >
        {change ? (
          <SpendingChangeBadge
            change={change}
            previousMonthName={previousMonthName}
          />
        ) : (
          <span className={HINT_CLASS_NAME}>
            {summary.spentMinor === 0
              ? "Nothing logged yet"
              : `Nothing to compare with ${previousMonthName}`}
          </span>
        )}
      </StatCard>

      <StatCard
        label="Recurring bills paid"
        value={
          <>
            {paid} <span className="text-muted text-[22px]">of {total}</span>
          </>
        }
      >
        {total > 0 ? (
          <ProgressBar
            percent={calculatePercent(paid, total)}
            label="Recurring bills paid"
          />
        ) : (
          <span className={HINT_CLASS_NAME}>No recurring bills yet</span>
        )}
      </StatCard>

      <StatCard
        label="Saved toward goals"
        value={money.formatShort(summary.savedTowardGoalsMinor)}
      >
        <span className={HINT_CLASS_NAME}>
          {summary.savingsGoalCount === 0
            ? "No savings goals yet"
            : `Across ${summary.savingsGoalCount} savings ${
                summary.savingsGoalCount === 1 ? "goal" : "goals"
              }`}
        </span>
      </StatCard>
    </section>
  );
}
