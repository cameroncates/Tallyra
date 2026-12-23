import { ChevronDown } from "lucide-react";
import { formatCount } from "@/shared/lib/count";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import { expenseStatus } from "../domain/expense-month";
import { summarizeSameExpenses } from "../domain/same-expenses";
import { CategoryIcon } from "./category-icon";
import {
  EXPENSE_ROW_COLUMNS_CLASS_NAME,
  ExpenseRow,
  StatusPill,
  statusLabel,
  type ExpenseRowProps,
} from "./expense-row";

interface ExpenseRowGroupProps extends Omit<
  ExpenseRowProps,
  "expense" | "inGroup"
> {
  /** Two or more entries for the same thing, in the list's order. */
  expenses: Expense[];
  /** Which card it's in: a paid group reads "All paid", a due one shows its soonest. */
  section: "due" | "paid";
}

/**
 * Several entries for the same thing (e.g. three payments to Father) as one row with
 * their total, opening onto each entry. A native disclosure, so opening and closing
 * needs no JavaScript; each entry keeps its own Mark paid and editor.
 */
export function ExpenseRowGroup({
  expenses,
  section,
  ...rowProps
}: ExpenseRowGroupProps) {
  const { money, dates, today } = rowProps;
  const first = expenses[0]!;
  const { totalMinor, firstDate, lastDate } = summarizeSameExpenses(expenses);
  const range = dates.formatShortRange(firstDate, lastDate);
  const count = formatCount(expenses.length, "payment", "payments");
  const category = expenseCategoryLabel(first.category);
  const soonest = expenseStatus(first, today);

  return (
    <li>
      <details className="group/same">
        <summary
          className={`hover:bg-surface-muted/60 group-open/same:bg-surface-muted/40 flex w-full cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors focus-visible:-outline-offset-2 md:min-h-17 md:px-5 md:py-2 [&::-webkit-details-marker]:hidden ${EXPENSE_ROW_COLUMNS_CLASS_NAME}`}
        >
          <span className="relative shrink-0">
            <CategoryIcon category={first.category} />
            <span
              aria-hidden="true"
              className="bg-ink text-surface ring-surface absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ring-2"
            >
              {expenses.length}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-ink truncate text-[15px] font-semibold">
              {first.name}
            </span>
            <span className="text-muted text-[13px] md:hidden">
              <span className="sr-only">{category}, </span>
              {count} · {range}
            </span>
            <span className="text-muted hidden text-[13px] md:block">
              {category} · {count}
            </span>
          </span>
          <span className="text-ink-soft hidden text-sm tabular-nums md:block">
            {range}
          </span>
          <span className="hidden md:block">
            {section === "paid" ? (
              <StatusPill kind="paid" label="All paid" />
            ) : (
              <StatusPill
                kind={soonest.kind}
                label={statusLabel(soonest, dates)}
              />
            )}
          </span>
          <span className="flex flex-col items-end gap-1.5">
            <span className="text-ink font-semibold tabular-nums">
              {money.format(totalMinor)}
            </span>
            <ToggleHint
              count={expenses.length}
              className="inline-flex md:hidden"
            />
          </span>
          <ToggleHint
            count={expenses.length}
            className="hidden justify-self-end md:inline-flex"
          />
        </summary>
        {/* One guide line down the middle of the icon column (row padding + half of 2.5rem), inset at both ends. */}
        <ul
          aria-label={`${first.name}, ${count}`}
          className="bg-surface-muted/40 motion-safe:animate-page-enter before:bg-border relative pt-1 pb-2 before:pointer-events-none before:absolute before:top-3 before:bottom-4 before:left-[35px] before:z-[1] before:w-0.5 before:rounded-full md:before:left-[39px]"
        >
          {expenses.map((expense) => (
            <ExpenseRow
              key={expense.id}
              expense={expense}
              inGroup
              {...rowProps}
            />
          ))}
        </ul>
      </details>
    </li>
  );
}

/**
 * "Show 3" while closed, "Hide" while open; the summary itself tells screen readers it's
 * expandable. `className` sets how it displays.
 */
function ToggleHint({
  count,
  className,
}: {
  count: number;
  className: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`bg-surface-muted text-ink min-h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${className}`}
    >
      <span className="group-open/same:hidden">Show {count}</span>
      <span className="hidden group-open/same:inline">Hide</span>
      <ChevronDown
        className="size-3.5 transition-transform group-open/same:rotate-180 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </span>
  );
}
