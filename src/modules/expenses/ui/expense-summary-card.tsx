import type { MoneyFormatter } from "@/shared/lib/money";
import { ProgressBar } from "@/shared/ui/progress-bar";
import type { ExpenseMonthSummary } from "../domain/expense-month";

interface ExpenseSummaryCardProps {
  summary: ExpenseMonthSummary;
  money: MoneyFormatter;
  /** "this month" or e.g. "in November 2026". */
  periodLabel: string;
  /** Money lent this month and still owed to the person; never part of what was spent. */
  lending?: { lentMinor: number; owedMinor: number };
}

export function ExpenseSummaryCard({
  summary,
  money,
  periodLabel,
  lending,
}: ExpenseSummaryCardProps) {
  const recurringPercent =
    summary.recurringCount === 0
      ? 0
      : (summary.recurringPaidCount / summary.recurringCount) * 100;

  return (
    <section
      aria-label="Month summary"
      className="bg-accent text-on-accent shadow-accent/25 flex flex-col gap-4 rounded-[22px] p-5 shadow-lg md:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="flex flex-col gap-1">
          <span className="text-on-accent/80 text-sm">Spent {periodLabel}</span>
          <span className="font-display text-[34px] leading-none font-semibold tracking-tight tabular-nums">
            {money.format(summary.totalMinor)}
          </span>
        </div>
        {summary.dueMinor > 0 ? (
          <div className="flex flex-col gap-1 text-right">
            <span className="text-on-accent/80 text-sm">Still due</span>
            <span className="font-display text-xl font-semibold tabular-nums">
              {money.format(summary.dueMinor)}
            </span>
          </div>
        ) : null}
      </div>

      {lending && (lending.lentMinor > 0 || lending.owedMinor > 0) ? (
        <div className="border-on-accent/20 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3 text-[13px]">
          <span className="text-on-accent/80">
            {lending.lentMinor > 0 ? (
              <>
                <strong className="text-on-accent font-semibold">
                  Lent {money.format(lending.lentMinor)}
                </strong>{" "}
                · not counted as spent
              </>
            ) : (
              "Lent money isn't counted as spent"
            )}
          </span>
          {lending.owedMinor > 0 ? (
            <span className="text-on-accent font-semibold tabular-nums">
              {money.format(lending.owedMinor)} still owed to you
            </span>
          ) : null}
        </div>
      ) : null}

      {summary.recurringCount > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="text-on-accent/80 flex justify-between text-[13px]">
            <span>Recurring bills paid</span>
            <span className="text-on-accent font-semibold">
              {summary.recurringPaidCount} of {summary.recurringCount}
            </span>
          </div>
          <ProgressBar
            percent={recurringPercent}
            label="Recurring bills paid"
            tone="inverse"
          />
        </div>
      ) : null}
    </section>
  );
}
