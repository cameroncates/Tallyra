import Link from "next/link";
import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel } from "@/shared/lib/month";
import { expenseCategoryLabel } from "../../domain/categories";
import type { Expense } from "../../domain/expense";
import { groupExpenses, isOverdue } from "../../domain/expense-month";
import type { YearMonth } from "../../domain/expense-year";
import { expensesHref } from "../../domain/routes";
import { CategoryIcon } from "../category-icon";
import { CURRENT_MONTH_ATTRIBUTE } from "./current-month-marker";

/** Enough to read the month at a glance; the rest is a tap away in the month itself. */
const VISIBLE_ROWS = 8;

const COLUMN_CLASS_NAMES: Readonly<Record<YearMonth["status"], string>> = {
  past: "border-border bg-surface border",
  current: "border-accent bg-surface shadow-accent/15 border-2 shadow-lg",
  upcoming: "border-border bg-surface-muted/40 border-[1.5px] border-dashed",
};

interface RowProps {
  expense: Expense;
  status: YearMonth["status"];
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
}

function DueLine({ expense, status, today, dates }: Omit<RowProps, "money">) {
  if (expense.paidOn !== null) {
    return null;
  }
  const date = dates.formatShort(expense.date);
  const text =
    status === "upcoming"
      ? `Due ${date}`
      : status === "past"
        ? `Unpaid · ${date}`
        : isOverdue(expense, today)
          ? `Overdue · ${date}`
          : `Due ${date}`;
  return (
    <span
      className={`text-[11px] font-medium ${status === "upcoming" ? "text-muted" : "text-attention"}`}
    >
      {text}
    </span>
  );
}

function YearRow(props: RowProps) {
  const { expense, status, money } = props;
  return (
    <li className="flex min-h-10 items-center gap-2.5 rounded-[10px] px-2">
      <CategoryIcon category={expense.category} size="small" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] font-semibold">
          <span className="sr-only">
            {expenseCategoryLabel(expense.category)}:{" "}
          </span>
          {expense.name}
        </span>
        <DueLine {...props} />
      </span>
      <span
        className={`text-[13px] font-semibold tabular-nums ${status === "upcoming" ? "text-muted" : "text-ink"}`}
      >
        {money.format(expense.amountMinor)}
      </span>
    </li>
  );
}

interface YearMonthColumnProps {
  yearMonth: YearMonth;
  today: CalendarDate;
  locale: string;
  money: MoneyFormatter;
  dates: DateFormatter;
}

export function YearMonthColumn({
  yearMonth,
  today,
  locale,
  money,
  dates,
}: YearMonthColumnProps) {
  const { month, status, summary } = yearMonth;
  const groups = groupExpenses(yearMonth.expenses);
  const rows = [...groups.due, ...groups.paid];
  const hidden = rows.length - VISIBLE_ROWS;
  const paidPercent =
    status === "upcoming" || summary.totalMinor === 0
      ? 0
      : Math.round((summary.paidMinor / summary.totalMinor) * 100);
  const monthName = formatMonthLabel(month, locale, "monthOnly");
  const statusText =
    status === "upcoming"
      ? `${summary.unpaidCount} ${summary.unpaidCount === 1 ? "bill" : "bills"} scheduled`
      : summary.dueMinor === 0
        ? rows.length === 0
          ? "Nothing yet"
          : "All paid"
        : `${summary.unpaidCount} ${status === "past" ? "unpaid" : "still due"} · ${money.format(summary.dueMinor)}`;

  return (
    <section
      id={`month-${month}`}
      aria-label={formatMonthLabel(month, locale)}
      {...(status === "current" ? { [CURRENT_MONTH_ATTRIBUTE]: "true" } : {})}
      className={`flex w-[85vw] max-w-80 shrink-0 snap-center flex-col overflow-hidden rounded-[18px] md:w-62 ${COLUMN_CLASS_NAMES[status]}`}
    >
      <Link
        href={expensesHref({ month })}
        className="border-border/60 hover:bg-surface-muted/50 flex flex-col gap-2.5 border-b px-4 pt-4 pb-3.5 transition-colors"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="font-display text-lg font-semibold tracking-tight">
            {monthName}
          </span>
          {status === "current" ? (
            <span className="bg-accent-soft text-accent rounded-full px-2 py-0.5 text-[11px] font-semibold">
              This month
            </span>
          ) : status === "upcoming" ? (
            <span className="bg-surface-muted text-muted rounded-full px-2 py-0.5 text-[11px] font-semibold">
              Upcoming
            </span>
          ) : null}
        </span>
        <span className="font-display text-2xl font-semibold tracking-tight tabular-nums">
          {status === "upcoming" ? "Planned " : ""}
          {money.format(summary.totalMinor)}
        </span>
        <span
          aria-hidden="true"
          className="bg-surface-muted flex h-1.5 gap-0.5 overflow-hidden rounded-full"
        >
          {paidPercent > 0 ? (
            <span
              className="bg-accent h-full"
              style={{ width: `${paidPercent}%` }}
            />
          ) : null}
          {summary.dueMinor > 0 ? (
            <span
              className={`h-full flex-1 ${status === "upcoming" ? "bg-border" : "bg-attention/55"}`}
            />
          ) : null}
        </span>
        <span
          className={`text-[13px] font-medium ${status === "upcoming" || rows.length === 0 ? "text-muted" : summary.dueMinor > 0 ? "text-attention" : "text-accent"}`}
        >
          {statusText}
        </span>
      </Link>

      {rows.length > 0 ? (
        <ul className="flex flex-col gap-0.5 p-2">
          {rows.slice(0, VISIBLE_ROWS).map((expense) => (
            <YearRow
              key={expense.id}
              expense={expense}
              status={status}
              today={today}
              money={money}
              dates={dates}
            />
          ))}
        </ul>
      ) : null}
      {hidden > 0 ? (
        <Link
          href={expensesHref({ month })}
          className="text-accent hover:bg-accent-soft mx-2 mb-2 flex min-h-11 items-center rounded-[10px] px-2 text-[13px] font-semibold transition-colors"
        >
          + {hidden} more in {monthName}
        </Link>
      ) : null}
    </section>
  );
}
