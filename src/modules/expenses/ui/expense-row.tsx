import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import { isOverdue } from "../domain/expense-month";
import { CarriedTag, carriedFromLabel } from "./carried-tag";
import { CategoryIcon } from "./category-icon";
import { EditExpenseButton } from "./expense-editor";
import { MarkPaidButton } from "./mark-paid-button";

interface ExpenseRowProps {
  expense: Expense;
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

function ExpenseStatus({
  expense,
  today,
  dates,
}: Omit<ExpenseRowProps, "money" | "locale">) {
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

/**
 * A Server Component row; only the button that opens the editor and "Mark paid" run in
 * the browser. "Mark paid" is a sibling of the row's button (buttons can't be nested).
 */
export function ExpenseRow({
  expense,
  today,
  money,
  dates,
  locale,
}: ExpenseRowProps) {
  const isUnpaid = expense.paidOn === null;
  const carriedFrom = carriedFromLabel(expense, locale);

  return (
    <li className="relative">
      <EditExpenseButton
        expense={expense}
        className="border-border bg-surface hover:border-ink/15 hover:bg-surface-muted/60 flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors"
      >
        <CategoryIcon category={expense.category} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="text-ink truncate text-[15px] font-semibold">
              {expense.name}
            </span>
            {carriedFrom ? <CarriedTag label={carriedFrom} /> : null}
          </span>
          <span className="text-[13px]">
            <span className="sr-only">
              {expenseCategoryLabel(expense.category)},{" "}
            </span>
            <ExpenseStatus expense={expense} today={today} dates={dates} />
          </span>
        </span>
        <span className="flex flex-col items-end gap-1.5">
          <span className="text-ink font-semibold tabular-nums">
            {money.format(expense.amountMinor)}
          </span>
          {/* Room for "Mark paid", which sits over this spot outside the row's button. */}
          {isUnpaid ? <span aria-hidden="true" className="h-7" /> : null}
        </span>
      </EditExpenseButton>
      {isUnpaid ? (
        <span className="absolute right-3.5 bottom-3">
          <MarkPaidButton expenseId={expense.id} expenseName={expense.name} />
        </span>
      ) : null}
    </li>
  );
}
