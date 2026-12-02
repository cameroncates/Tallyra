import { ChevronDown } from "lucide-react";
import type { MoneyFormatter } from "@/shared/lib/money";
import { expenseCategoryLabel } from "../../domain/categories";
import type { YearSummary } from "../../domain/expense-year";
import { CategoryIcon } from "../category-icon";

interface SummaryProps {
  summary: YearSummary;
  money: MoneyFormatter;
  /** "Spent in 2025", "Spent so far in 2026". */
  periodLabel: string;
}

function percentOf(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

function Bar({ percent }: { percent: number }) {
  return (
    <span
      aria-hidden="true"
      className="bg-surface-muted block h-2 overflow-hidden rounded-full"
    >
      <span
        className="bg-accent block h-full rounded-full"
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

function SplitRow({
  label,
  amountMinor,
  totalMinor,
  money,
}: {
  label: string;
  amountMinor: number;
  totalMinor: number;
  money: MoneyFormatter;
}) {
  const percent = percentOf(amountMinor, totalMinor);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">
          {money.format(amountMinor)}
        </span>
      </div>
      <Bar percent={percent} />
      <span className="text-muted text-xs">{percent}% of the total</span>
    </div>
  );
}

function CategoryBreakdown({
  summary,
  money,
}: Omit<SummaryProps, "periodLabel">) {
  const largest = summary.topCategories[0]?.totalMinor ?? 0;
  return (
    <ul className="flex flex-col gap-2">
      {summary.topCategories.map(({ category, totalMinor }) => (
        <li
          key={category ?? "rest"}
          className="grid grid-cols-[2rem_minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-2.5 text-[13px]"
        >
          <CategoryIcon category={category ?? "other"} size="small" />
          <span className="text-ink-soft truncate">
            {category ? expenseCategoryLabel(category) : "Everything else"}
          </span>
          <Bar percent={Math.max(2, percentOf(totalMinor, largest))} />
          <span className="text-right font-semibold tabular-nums">
            {money.format(totalMinor)}
          </span>
        </li>
      ))}
    </ul>
  );
}

const TILE_CLASS_NAME =
  "border-border bg-surface flex flex-col gap-1 rounded-[18px] border px-[18px] py-3.5";

/** The year at a glance, as a row of tiles (from md up). */
export function YearSummaryTiles({
  summary,
  money,
  periodLabel,
}: SummaryProps) {
  return (
    <section
      aria-label="Year summary"
      className="hidden items-stretch gap-4 px-10 md:flex"
    >
      <div className="bg-accent text-on-accent shadow-accent/20 flex w-[300px] shrink-0 flex-col justify-between gap-4 rounded-[22px] p-5 shadow-lg">
        <div className="flex flex-col gap-1">
          <span className="text-on-accent/80 text-sm">{periodLabel}</span>
          <span className="font-display text-[38px] leading-tight font-semibold tracking-tight tabular-nums">
            {money.format(summary.totalMinor)}
          </span>
        </div>
        <div className="flex gap-5 text-[13px]">
          <div className="flex flex-col gap-0.5">
            <span className="text-on-accent/80">Paid</span>
            <span className="font-semibold tabular-nums">
              {money.format(summary.paidMinor)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-on-accent/80">Unpaid</span>
            <span className="font-semibold tabular-nums">
              {money.format(summary.unpaidMinor)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex w-[200px] shrink-0 flex-col gap-3">
        <div className={`${TILE_CLASS_NAME} flex-1 justify-center`}>
          <span className="text-muted text-[13px]">Monthly average</span>
          <span className="font-display text-[22px] font-semibold tabular-nums">
            {money.format(summary.monthlyAverageMinor)}
          </span>
        </div>
        <div className={`${TILE_CLASS_NAME} flex-1 justify-center`}>
          <span className="text-muted text-[13px]">Unpaid bills</span>
          <span
            className={`font-display text-[22px] font-semibold ${summary.unpaidCount > 0 ? "text-attention" : "text-accent"}`}
          >
            {summary.unpaidCount === 0
              ? "None"
              : `${summary.unpaidCount} ${summary.unpaidCount === 1 ? "bill" : "bills"}`}
          </span>
        </div>
      </div>

      <div className={`${TILE_CLASS_NAME} w-[260px] shrink-0 gap-3.5`}>
        <span className="text-ink-soft text-[13px] font-semibold">
          Bills or everyday spending
        </span>
        <SplitRow
          label="Monthly bills"
          amountMinor={summary.billsMinor}
          totalMinor={summary.totalMinor}
          money={money}
        />
        <SplitRow
          label="Everyday spending"
          amountMinor={summary.everydayMinor}
          totalMinor={summary.totalMinor}
          money={money}
        />
      </div>

      <div className={`${TILE_CLASS_NAME} min-w-0 flex-1 gap-2.5`}>
        <span className="text-ink-soft text-[13px] font-semibold">
          Where it went
        </span>
        <CategoryBreakdown summary={summary} money={money} />
      </div>
    </section>
  );
}

/** The year at a glance on phones: total and unpaid, with the rest a tap away. */
export function YearSummaryCard({ summary, money, periodLabel }: SummaryProps) {
  return (
    <section
      aria-label="Year summary"
      className="border-border bg-surface mx-4 flex flex-col gap-3 rounded-[18px] border px-4 py-3.5 md:hidden"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-muted text-xs">{periodLabel}</span>
          <span className="font-display text-2xl font-semibold tracking-tight tabular-nums">
            {money.format(summary.totalMinor)}
          </span>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-muted text-xs">Unpaid</span>
          <span
            className={`text-[15px] font-semibold tabular-nums ${summary.unpaidMinor > 0 ? "text-attention" : "text-accent"}`}
          >
            {money.format(summary.unpaidMinor)}
          </span>
        </div>
      </div>

      {/* Native disclosure: opens and closes without any JavaScript. */}
      <details className="group">
        <summary className="text-accent -ml-2 flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 rounded-xl px-2 text-[13px] font-semibold [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Show breakdown</span>
          <span className="hidden group-open:inline">Hide breakdown</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <div className="border-border/70 mt-1 flex flex-col gap-3 border-t pt-3 text-[13px]">
          <div className="flex justify-between">
            <span className="text-muted">Monthly average</span>
            <span className="font-semibold tabular-nums">
              {money.format(summary.monthlyAverageMinor)}
            </span>
          </div>
          <SplitRow
            label="Monthly bills"
            amountMinor={summary.billsMinor}
            totalMinor={summary.totalMinor}
            money={money}
          />
          <SplitRow
            label="Everyday spending"
            amountMinor={summary.everydayMinor}
            totalMinor={summary.totalMinor}
            money={money}
          />
          <span className="text-ink-soft pt-1 font-semibold">
            Where it went
          </span>
          <CategoryBreakdown summary={summary} money={money} />
        </div>
      </details>
    </section>
  );
}
