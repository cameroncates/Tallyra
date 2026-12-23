import Link from "next/link";
import type { MonthKey } from "@/shared/lib/month";
import { EXPENSE_FILTERS, type ExpenseFilter } from "../domain/expense-month";
import { expensesHref } from "../domain/routes";

const FILTER_LABELS: Readonly<Record<ExpenseFilter, string>> = {
  all: "All",
  unpaid: "Unpaid",
  recurring: "Recurring",
  lent: "Lent",
};

interface ExpenseFiltersProps {
  month: MonthKey;
  active: ExpenseFilter;
  unpaidCount: number;
  /** Loans the month shows; the Lent filter only appears when there are some. */
  loanCount: number;
}

/** Links rather than tabs: each filter has its own URL and works without JavaScript. */
export function ExpenseFilters({
  month,
  active,
  unpaidCount,
  loanCount,
}: ExpenseFiltersProps) {
  const filters = EXPENSE_FILTERS.filter(
    (filter) => filter !== "lent" || loanCount > 0 || active === "lent",
  );
  return (
    <nav aria-label="Filter expenses" className="min-w-0">
      <ul className="flex [scrollbar-width:none] gap-2 overflow-x-auto md:flex-wrap md:overflow-visible">
        {filters.map((filter) => (
          <li key={filter}>
            <Link
              href={expensesHref({ month, filter })}
              scroll={false}
              aria-current={filter === active ? "page" : undefined}
              className="border-border bg-surface text-ink-soft hover:bg-surface-muted aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-surface flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm font-medium whitespace-nowrap transition-colors aria-[current=page]:font-semibold md:px-4"
            >
              {FILTER_LABELS[filter]}
              {filter === "unpaid" && unpaidCount > 0
                ? ` · ${unpaidCount}`
                : ""}
              {filter === "lent" && loanCount > 0 ? ` · ${loanCount}` : ""}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
