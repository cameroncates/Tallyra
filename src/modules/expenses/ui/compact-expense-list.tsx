import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import type { Expense } from "../domain/expense";
import { isPastDue } from "../domain/expense-month";
import { carriedFromLabel } from "./carried-tag";
import { CompactChecklist, type CompactRow } from "./compact-checklist";

interface CompactExpenseListProps {
  /** In the month's own order; ticking an expense only moves it between sections. */
  expenses: Expense[];
  showsPaid: boolean;
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

/**
 * Formats each row on the server, so the formatters never ship to the browser. Amounts
 * drop decimals they don't need, so they stay exact but scan quickly.
 */
export function CompactExpenseList({
  expenses,
  showsPaid,
  today,
  money,
  dates,
  locale,
}: CompactExpenseListProps) {
  const rows: CompactRow[] = expenses.map((expense) => ({
    expense,
    paid: expense.paidOn !== null,
    pastDue: isPastDue(expense, today),
    dateLabel: dates.formatShort(expense.date),
    amountLabel: money.formatShort(expense.amountMinor),
    carriedFromLabel: carriedFromLabel(expense, locale),
  }));

  return <CompactChecklist rows={rows} showsPaid={showsPaid} />;
}
