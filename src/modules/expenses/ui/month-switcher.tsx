import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  formatMonthLabel,
  parseMonthKey,
  nextMonthKey,
  previousMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import type { ExpenseFilter } from "../domain/expense-month";
import { expensesHref, expensesYearHref } from "../domain/routes";

const ARROW_CLASS_NAME =
  "text-ink-soft hover:bg-surface-muted hover:text-ink flex size-11 items-center justify-center rounded-xl transition-colors";

interface MonthSwitcherProps {
  month: MonthKey;
  currentMonth: MonthKey;
  filter: ExpenseFilter;
  locale: string;
  /** Shown next to the month, e.g. its "Completed" badge. */
  badge?: ReactNode;
}

/**
 * Plain links: the month lives in the URL, so this needs no client-side JavaScript.
 * `scroll={false}` keeps the page where it is while the month changes.
 */
export function MonthSwitcher({
  month,
  currentMonth,
  filter,
  locale,
  badge,
}: MonthSwitcherProps) {
  const previous = previousMonthKey(month);
  const next = nextMonthKey(month);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <nav aria-label="Month" className="flex items-center gap-1">
          <Link
            href={expensesHref({ month: previous, filter })}
            scroll={false}
            aria-label={`Previous month, ${formatMonthLabel(previous, locale)}`}
            className={ARROW_CLASS_NAME}
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <h2 aria-live="polite" className="min-w-44">
            {/* The month opens the year view, at the month's year. */}
            <Link
              href={expensesYearHref({
                year: parseMonthKey(month).year,
                from: month,
              })}
              className="font-display hover:bg-surface-muted flex min-h-11 items-center justify-center gap-1 rounded-xl px-2 text-[22px] font-semibold tracking-tight transition-colors"
            >
              {formatMonthLabel(month, locale)}
              <span className="sr-only">, open the year view</span>
              <ChevronDown className="text-muted size-4" aria-hidden="true" />
            </Link>
          </h2>
          <Link
            href={expensesHref({ month: next, filter })}
            scroll={false}
            aria-label={`Next month, ${formatMonthLabel(next, locale)}`}
            className={ARROW_CLASS_NAME}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </nav>
        {badge}
      </div>

      {month !== currentMonth ? (
        <Link
          href={expensesHref({ month: currentMonth, filter })}
          scroll={false}
          className="text-accent hover:bg-accent-soft flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors"
        >
          Back to this month
        </Link>
      ) : null}
    </div>
  );
}
