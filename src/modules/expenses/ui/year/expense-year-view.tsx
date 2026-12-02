import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import { createMoneyFormatter } from "@/shared/lib/money";
import {
  formatMonthLabel,
  parseMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import { buttonClassName } from "@/shared/ui/button";
import type { ExpenseYear } from "../../application/get-expense-year";
import { expensesHref, expensesYearHref } from "../../domain/routes";
import { JumpToCurrentMonth, YearBoard } from "./year-board";
import { YearMonthColumn } from "./year-month-column";
import { YearSummaryCard, YearSummaryTiles } from "./year-summary";

const BOARD_ID = "year-board";
const CHIPS_ID = "year-month-chips";

const ICON_BUTTON_CLASS_NAME =
  "text-ink-soft hover:bg-surface-muted hover:text-ink flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors";

interface ExpenseYearViewProps {
  data: ExpenseYear;
  today: CalendarDate;
  /** The month the view was opened from; closing returns there. */
  from: MonthKey | null;
  locale: string;
}

/** The whole year, month by month, with what it all adds up to. */
export function ExpenseYearView({
  data,
  today,
  from,
  locale,
}: ExpenseYearViewProps) {
  const money = createMoneyFormatter(data.currency, locale);
  const dates = createDateFormatter(locale);
  const currentYear = parseMonthKey(data.currentMonth).year;
  const isCurrentYear = data.year === currentYear;
  const hasSpending = data.summary.totalMinor > 0;
  const periodLabel = isCurrentYear
    ? `Spent so far in ${data.year}`
    : `Spent in ${data.year}`;
  const backTo = from ?? data.currentMonth;

  return (
    <div className="flex flex-col gap-5 pt-5 md:gap-6 md:pt-7">
      <header className="flex items-center justify-between gap-2 px-2 md:px-10">
        <nav aria-label="Year" className="flex items-center gap-1 md:gap-3">
          <Link
            href={expensesYearHref({
              year: data.year - 1,
              from: from ?? undefined,
            })}
            aria-label={`Previous year, ${data.year - 1}`}
            className={ICON_BUTTON_CLASS_NAME}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <div className="flex min-w-24 flex-col items-center gap-0.5 md:min-w-48">
            <h1 className="font-display text-2xl leading-none font-semibold tracking-tight md:text-[34px]">
              {data.year}
            </h1>
            <span className="text-muted hidden text-sm md:block">
              Your year, month by month
            </span>
          </div>
          <Link
            href={expensesYearHref({
              year: data.year + 1,
              from: from ?? undefined,
            })}
            aria-label={`Next year, ${data.year + 1}`}
            className={ICON_BUTTON_CLASS_NAME}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {isCurrentYear ? (
            // Wrapped: the button's own display class would override `hidden`.
            <span className="hidden md:block">
              <JumpToCurrentMonth
                boardId={BOARD_ID}
                className={buttonClassName("secondary")}
              />
            </span>
          ) : null}
          <Link
            href={expensesHref({ month: backTo })}
            aria-label={`Close, back to ${formatMonthLabel(backTo, locale)}`}
            className={ICON_BUTTON_CLASS_NAME}
          >
            <X className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <nav
        id={CHIPS_ID}
        aria-label="Months"
        className="-mt-2 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 md:hidden"
      >
        {data.months.map(({ month, status }) => (
          <a
            key={month}
            href={`#month-${month}`}
            aria-current={status === "current" ? "date" : undefined}
            className="border-border bg-surface text-ink-soft aria-[current=date]:border-ink aria-[current=date]:bg-ink aria-[current=date]:text-surface flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium aria-[current=date]:font-semibold"
          >
            {formatMonthLabel(month, locale, "short")}
          </a>
        ))}
      </nav>

      {hasSpending ? (
        <>
          <YearSummaryTiles
            summary={data.summary}
            money={money}
            periodLabel={periodLabel}
          />
          <YearSummaryCard
            summary={data.summary}
            money={money}
            periodLabel={periodLabel}
          />
        </>
      ) : (
        <p className="border-border text-muted mx-4 rounded-[18px] border border-dashed px-5 py-4 text-[15px] md:mx-10">
          Nothing spent in {data.year} yet. The bills already scheduled are
          below.
        </p>
      )}

      <YearBoard
        id={BOARD_ID}
        chipsId={CHIPS_ID}
        label={`${data.year}, month by month`}
      >
        {data.months.map((yearMonth) => (
          <YearMonthColumn
            key={yearMonth.month}
            yearMonth={yearMonth}
            today={today}
            locale={locale}
            money={money}
            dates={dates}
          />
        ))}
      </YearBoard>
    </div>
  );
}
