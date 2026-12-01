import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import { isOverdue } from "../domain/expense-month";
import { CategoryIcon } from "./category-icon";
import { EditExpenseButton } from "./expense-editor";

interface ExpenseRowProps {
  expense: Expense;
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
}

function ExpenseStatus({
  expense,
  today,
  dates,
}: Omit<ExpenseRowProps, "money">) {
  const date = dates.formatShort(expense.date);

  if (expense.paidOn === null) {
    return (
      <span className="text-attention font-medium">
        {isOverdue(expense, today) ? `Overdue · ${date}` : `Due ${date}`}
      </span>
    );
  }

  return (
    <span className="text-muted">
      {expense.recurringExpenseId ? `Recurring · ${date}` : date}
    </span>
  );
}

/** A Server Component row; only the button that opens the editor runs in the browser. */
export function ExpenseRow({ expense, today, money, dates }: ExpenseRowProps) {
  return (
    <li>
      <EditExpenseButton
        expense={expense}
        className="border-border bg-surface hover:border-ink/15 hover:bg-surface-muted/60 flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors"
      >
        <CategoryIcon category={expense.category} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ink truncate text-[15px] font-semibold">
            {expense.name}
          </span>
          <span className="text-[13px]">
            <span className="sr-only">
              {expenseCategoryLabel(expense.category)},{" "}
            </span>
            <ExpenseStatus expense={expense} today={today} dates={dates} />
          </span>
        </span>
        <span className="text-ink font-semibold tabular-nums">
          {money.format(expense.amountMinor)}
        </span>
      </EditExpenseButton>
    </li>
  );
}
