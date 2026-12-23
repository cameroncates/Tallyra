import { formatCount } from "@/shared/lib/count";
import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import { sumMinorUnits, type MoneyFormatter } from "@/shared/lib/money";
import type { Expense } from "../domain/expense";
import { groupSameExpenses } from "../domain/same-expenses";
import { EXPENSE_ROW_COLUMNS_CLASS_NAME, ExpenseRow } from "./expense-row";
import { ExpenseRowGroup } from "./expense-row-group";

const GROUPS = {
  due: { title: "Still due", totalClassName: "text-attention" },
  paid: { title: "Paid", totalClassName: "text-ink" },
} as const;

interface ExpenseGroupProps {
  kind: keyof typeof GROUPS;
  expenses: Expense[];
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

/**
 * One card per group, with its count and total, and column labels from md up. Entries
 * for the same thing fold into one row with their total.
 */
export function ExpenseGroup({
  kind,
  expenses,
  ...rowProps
}: ExpenseGroupProps) {
  if (expenses.length === 0) {
    return null;
  }
  const { title, totalClassName } = GROUPS[kind];
  const totalMinor = sumMinorUnits(
    expenses.map((expense) => expense.amountMinor),
  );

  return (
    <section className="border-border bg-surface overflow-hidden rounded-2xl border">
      <header className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 md:px-5">
        <span className="flex items-baseline gap-2.5">
          <h3 className="font-display text-[17px] font-semibold tracking-tight">
            {title}
          </h3>
          <span className="text-muted text-[13px]">
            {formatCount(expenses.length, "expense", "expenses")}
          </span>
        </span>
        <span
          className={`font-display font-semibold tabular-nums ${totalClassName}`}
        >
          {rowProps.money.format(totalMinor)}
        </span>
      </header>
      <div
        aria-hidden="true"
        className={`border-border/70 bg-surface-muted/40 text-muted hidden border-y px-5 py-2 text-xs font-semibold ${EXPENSE_ROW_COLUMNS_CLASS_NAME}`}
      >
        <span />
        <span>Expense</span>
        <span>Due date</span>
        <span>Status</span>
        <span className="text-right">Amount</span>
        <span />
      </div>
      <ul className="divide-border/70 border-border/70 divide-y border-t md:border-t-0">
        {groupSameExpenses(expenses, (expense) => expense).map((entry) =>
          entry.kind === "single" ? (
            <ExpenseRow
              key={entry.item.id}
              expense={entry.item}
              {...rowProps}
            />
          ) : (
            <ExpenseRowGroup
              key={entry.key}
              section={kind}
              expenses={entry.items}
              {...rowProps}
            />
          ),
        )}
      </ul>
    </section>
  );
}
