import { ArrowDownLeft, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import type { MoneyFormatter } from "@/shared/lib/money";
import { ProgressBar } from "@/shared/ui/progress-bar";
import type { ExpenseMonthSummary } from "../domain/expense-month";

/** The month's income as the summary shows it. */
export interface SummaryIncome {
  receivedMinor: number;
  expectedMinor: number;
  totalMinor: number;
  /** All the month's income less all its bills; negative when the bills come to more. */
  balanceMinor: number;
}

interface ExpenseSummaryCardProps {
  summary: ExpenseMonthSummary;
  money: MoneyFormatter;
  /** "this month" or e.g. "in November 2026". */
  periodLabel: string;
  /** "This month" or e.g. "November 2026": the title of the balance card. */
  monthTitle: string;
  /** Left out when the month has no income; spending then has the row to itself. */
  income?: SummaryIncome;
}

const percentOf = (part: number, whole: number) =>
  whole === 0 ? 0 : (part / whole) * 100;

/** A white card's title row: a small coloured tile and a label. */
function CardTitle({
  icon,
  tile,
  children,
}: {
  icon: ReactNode;
  tile: string;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] ${tile}`}
      >
        {icon}
      </span>
      <span className="text-ink-soft text-sm font-semibold">{children}</span>
    </span>
  );
}

const WHITE_CARD_CLASS_NAME =
  "border-border bg-surface flex flex-col gap-3 rounded-[22px] border p-4 md:gap-3.5 md:p-5 xl:p-6";

/** "Income $1,104,620.00" or "Bills $1,471,100.00": one side of the balance. */
function BalanceLine({ label, amount }: { label: string; amount: string }) {
  return (
    <span className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="text-ink-soft font-medium tabular-nums">{amount}</span>
    </span>
  );
}

/**
 * The month at a glance, one job per card: what's been paid of the month's bills, what
 * came in of its income, and whether its income covers its bills.
 */
export function ExpenseSummaryCard({
  summary,
  money,
  periodLabel,
  monthTitle,
  income,
}: ExpenseSummaryCardProps) {
  return (
    <section
      aria-label="Month summary"
      className={
        income
          ? // Three in a row only when there's room; before that, spending spans the top.
            "grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]"
          : "grid"
      }
    >
      <section
        aria-label="Spending"
        className="bg-accent text-on-accent shadow-accent/25 col-span-2 flex flex-col gap-3.5 rounded-[22px] p-5 shadow-lg md:p-6 xl:col-span-1"
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-on-accent/85 text-sm">Paid {periodLabel}</span>
          <span className="font-display text-[32px] leading-none font-semibold tracking-tight tabular-nums md:text-[36px]">
            {money.format(summary.paidMinor)}
          </span>
          <span className="text-on-accent/85 text-sm tabular-nums">
            of {money.format(summary.totalMinor)} {periodLabel}
          </span>
        </div>
        <ProgressBar
          percent={percentOf(summary.paidMinor, summary.totalMinor)}
          label="Paid of the month's bills"
          tone="inverse"
        />
        <div className="text-on-accent/85 mt-auto flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px]">
          <span>
            {summary.dueMinor > 0 ? (
              <>
                <strong className="text-on-accent font-semibold tabular-nums">
                  {money.format(summary.dueMinor)}
                </strong>{" "}
                still due
              </>
            ) : (
              "Everything's paid"
            )}
          </span>
          {summary.recurringCount > 0 ? (
            <span>
              Recurring bills{" "}
              <strong className="text-on-accent font-semibold">
                {summary.recurringPaidCount} of {summary.recurringCount}
              </strong>
            </span>
          ) : null}
        </div>
      </section>

      {income ? (
        <>
          <section aria-label="Income so far" className={WHITE_CARD_CLASS_NAME}>
            <CardTitle
              tile="bg-tone-green-soft text-tone-green"
              icon={<ArrowDownLeft className="size-4" aria-hidden="true" />}
            >
              Income
            </CardTitle>
            <div className="flex flex-col gap-1">
              <span className="font-display text-ink text-xl leading-tight font-semibold tracking-tight tabular-nums xl:text-[28px] xl:leading-none">
                {money.format(income.receivedMinor)}
              </span>
              <span className="text-muted text-xs tabular-nums xl:text-sm">
                received of {money.format(income.totalMinor)}
              </span>
            </div>
            <ProgressBar
              percent={percentOf(income.receivedMinor, income.totalMinor)}
              label="Income received"
              tone="income"
            />
            <span className="text-muted mt-auto text-xs xl:text-[13px]">
              {income.expectedMinor > 0 ? (
                <>
                  <strong className="text-ink font-semibold tabular-nums">
                    {money.format(income.expectedMinor)}
                  </strong>{" "}
                  still to come
                </>
              ) : (
                "All of it is in"
              )}
            </span>
          </section>

          <section
            aria-label={`${monthTitle}'s balance`}
            className={WHITE_CARD_CLASS_NAME}
          >
            <CardTitle
              tile="bg-tone-slate-soft text-tone-slate"
              icon={<Wallet className="size-4" aria-hidden="true" />}
            >
              {monthTitle}
            </CardTitle>
            {/* Amber when the bills come to more: that needs attention. */}
            <span
              className={`flex flex-wrap items-baseline gap-x-1.5 ${income.balanceMinor < 0 ? "text-attention" : "text-accent"}`}
            >
              <span className="font-display text-xl leading-tight font-semibold tracking-tight tabular-nums xl:text-[28px] xl:leading-none">
                {money.format(Math.abs(income.balanceMinor))}
              </span>
              <span className="text-sm font-semibold">
                {income.balanceMinor < 0 ? "short" : "to spare"}
              </span>
            </span>
            <span className="text-muted mt-auto flex flex-col gap-0.5 text-xs xl:text-[13px]">
              <BalanceLine
                label="Income"
                amount={money.format(income.totalMinor)}
              />
              <BalanceLine
                label="Bills"
                amount={`−${money.format(summary.totalMinor)}`}
              />
            </span>
          </section>
        </>
      ) : null}
    </section>
  );
}
