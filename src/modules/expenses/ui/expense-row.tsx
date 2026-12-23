import { Repeat, Tally1 } from "lucide-react";
import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import {
  expenseStatus,
  isOverdue,
  type ExpenseStatus,
} from "../domain/expense-month";
import { CarriedTag, carriedFromLabel } from "./carried-tag";
import { CategoryIcon } from "./category-icon";
import { EditExpenseButton } from "./expense-editor";
import { MarkPaidButton } from "./mark-paid-button";

/**
 * From md up, rows and their group's column labels share these columns: icon, expense,
 * date, status, amount, and room for "Mark paid". One string, so they always line up.
 */
export const EXPENSE_ROW_COLUMNS_CLASS_NAME =
  "md:grid md:grid-cols-[2.5rem_minmax(0,1fr)_6rem_9.25rem_7rem_7rem] md:gap-x-4";

export interface ExpenseRowProps {
  expense: Expense;
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
  /**
   * Inside a group of the same expense: the group row already shows the name, icon and
   * category, so this row leads with a guide line and says whether it's recurring.
   */
  inGroup?: boolean;
}

/** The status line under the name on phones, e.g. "Overdue · Dec 2". */
function StatusLine({
  expense,
  today,
  dates,
  inGroup = false,
}: Omit<ExpenseRowProps, "money" | "locale">) {
  const date = dates.formatShort(expense.date);

  if (expense.paidOn === null) {
    return (
      <span className="text-attention font-medium">
        {isOverdue(expense, today) ? `Overdue · ${date}` : `Due ${date}`}
      </span>
    );
  }

  const status = expenseStatus(expense, today);
  // Only a payment on another day than the due date is worth a mention.
  const paidOn =
    status.kind === "paidLate"
      ? ` · Paid late ${dates.formatShort(status.paidOn)}`
      : status.kind === "paid" && status.paidOn
        ? ` · Paid ${dates.formatShort(status.paidOn)}`
        : "";
  return (
    <span className="text-muted">
      {/* In a group the row's title already says "Recurring". */}
      {expense.recurringExpenseId && !inGroup ? `Recurring · ${date}` : date}
      {paidOn}
    </span>
  );
}

const STATUS_PILL_CLASS_NAMES: Readonly<Record<ExpenseStatus["kind"], string>> =
  {
    overdue: "bg-attention-soft text-attention",
    due: "bg-surface-muted text-ink-soft",
    paid: "bg-accent-soft text-accent",
    // Not amber (it's settled and needs no attention), and not the grey of "Due" either.
    paidLate: "bg-tone-violet-soft text-tone-violet",
  };

export function StatusPill({
  kind,
  label,
}: {
  kind: ExpenseStatus["kind"];
  label: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap ${STATUS_PILL_CLASS_NAMES[kind]}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function statusLabel(
  status: ExpenseStatus,
  dates: DateFormatter,
): string {
  switch (status.kind) {
    case "overdue":
      return "Overdue";
    case "due":
      return status.daysLeft === 0
        ? "Due today"
        : status.daysLeft === 1
          ? "Due tomorrow"
          : `Due in ${status.daysLeft} days`;
    case "paid":
      return status.paidOn
        ? `Paid ${dates.formatShort(status.paidOn)}`
        : "Paid";
    case "paidLate":
      return `Paid late · ${dates.formatShort(status.paidOn)}`;
  }
}

/**
 * A Server Component row; only the button that opens the editor and "Mark paid" (or
 * "Mark unpaid") run in the browser. That button is a sibling of the row's button
 * (buttons can't be nested).
 * Phones show two lines; wider screens spread the row across its group's columns.
 */
export function ExpenseRow({
  expense,
  today,
  money,
  dates,
  locale,
  inGroup = false,
}: ExpenseRowProps) {
  const carriedFrom = carriedFromLabel(expense, locale);
  const status = expenseStatus(expense, today);

  return (
    <li className="relative">
      <EditExpenseButton
        expense={expense}
        className={`hover:bg-surface-muted/60 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 md:px-5 ${inGroup ? "md:min-h-14 md:py-1.5" : "md:min-h-17 md:py-2"} ${EXPENSE_ROW_COLUMNS_CLASS_NAME}`}
      >
        {inGroup ? (
          <GroupGuide />
        ) : (
          <CategoryIcon category={expense.category} />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            {inGroup ? (
              <GroupedTitle expense={expense} />
            ) : (
              <span className="text-ink truncate text-[15px] font-semibold">
                {expense.name}
              </span>
            )}
            {carriedFrom ? <CarriedTag label={carriedFrom} /> : null}
          </span>
          <span className="text-[13px] md:hidden">
            {inGroup ? null : (
              <span className="sr-only">
                {expenseCategoryLabel(expense.category)},{" "}
              </span>
            )}
            <StatusLine
              expense={expense}
              today={today}
              dates={dates}
              inGroup={inGroup}
            />
          </span>
          {inGroup ? null : (
            <span className="text-muted hidden items-center gap-1.5 text-[13px] md:flex">
              {expenseCategoryLabel(expense.category)}
              {expense.recurringExpenseId ? (
                <>
                  <span aria-hidden="true">·</span>
                  <Repeat className="size-3.5" aria-hidden="true" />
                  Recurring
                </>
              ) : null}
            </span>
          )}
        </span>
        <span className="text-ink-soft hidden text-sm tabular-nums md:block">
          {dates.formatShort(expense.date)}
        </span>
        <span className="hidden md:block">
          <StatusPill kind={status.kind} label={statusLabel(status, dates)} />
        </span>
        <span className="flex flex-col items-end gap-1.5">
          <span className="text-ink font-semibold tabular-nums">
            {money.format(expense.amountMinor)}
          </span>
          {/* Room for "Mark paid" or "Mark unpaid", which sits over this spot outside the row's button. */}
          <span aria-hidden="true" className="h-7 md:hidden" />
        </span>
        {/* The "Mark paid" / "Mark unpaid" column from md up; the button sits over it. */}
        <span aria-hidden="true" className="hidden md:block" />
      </EditExpenseButton>
      <span className="absolute right-4 bottom-3 md:top-1/2 md:right-5 md:bottom-auto md:-translate-y-1/2">
        <MarkPaidButton
          expenseId={expense.id}
          expenseName={expense.name}
          markAs={expense.paidOn === null ? "paid" : "unpaid"}
        />
      </span>
    </li>
  );
}

/** Keeps a grouped row's columns in line; the group's list draws its guide line here. */
function GroupGuide() {
  return <span aria-hidden="true" className="w-10 shrink-0" />;
}

/** "Recurring" or "One-time", with the name kept for screen readers. */
function GroupedTitle({ expense }: { expense: Expense }) {
  const recurring = expense.recurringExpenseId !== null;
  return (
    <span className="text-ink-soft flex min-w-0 items-center gap-2 text-[15px] font-medium">
      <span className="sr-only">{expense.name}, </span>
      {/* Both kinds carry an icon, so their words line up. */}
      {recurring ? (
        <Repeat className="text-muted size-4 shrink-0" aria-hidden="true" />
      ) : (
        <Tally1 className="text-muted size-4 shrink-0" aria-hidden="true" />
      )}
      {recurring ? "Recurring" : "One-time"}
    </span>
  );
}
