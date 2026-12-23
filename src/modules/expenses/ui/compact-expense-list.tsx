import type { ReactNode } from "react";
import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import type { Expense } from "../domain/expense";
import { isPastDue } from "../domain/expense-month";
import { groupSameExpenses } from "../domain/same-expenses";
import { carriedFromLabel } from "./carried-tag";
import { CompactChecklist, type CompactRow } from "./compact-checklist";
import {
  formatSameGroup,
  sameGroupEntriesKey,
  type SameGroupLabelsByEntries,
} from "./same-group-labels";

interface CompactExpenseListProps {
  /** In the month's own order; ticking an expense only moves it between sections. */
  expenses: Expense[];
  /** The user's currency, for the totals of groups of the same expense. */
  currency: string;
  showsPaid: boolean;
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
  afterDue?: ReactNode;
  afterPaid?: ReactNode;
}

/**
 * Formats each row on the server, so the formatters never ship to the browser. Amounts
 * drop decimals they don't need, so they stay exact but scan quickly.
 */
export function CompactExpenseList({
  expenses,
  currency,
  showsPaid,
  today,
  money,
  dates,
  locale,
  afterDue,
  afterPaid,
}: CompactExpenseListProps) {
  const rows: CompactRow[] = expenses.map((expense) => ({
    expense,
    paid: expense.paidOn !== null,
    pastDue: isPastDue(expense, today),
    dateLabel: dates.formatShort(expense.date),
    amountLabel: money.formatShort(expense.amountMinor),
    carriedFromLabel: carriedFromLabel(expense, locale),
  }));

  const groupLabels: SameGroupLabelsByEntries = {};
  for (const paid of [false, true]) {
    const section = expenses.filter(
      (expense) => (expense.paidOn !== null) === paid,
    );
    for (const entry of groupSameExpenses(section, (expense) => expense)) {
      if (entry.kind === "group") {
        groupLabels[sameGroupEntriesKey(entry.items)] = formatSameGroup(
          entry.items,
          money,
          dates,
        );
      }
    }
  }

  return (
    <CompactChecklist
      rows={rows}
      groupLabels={groupLabels}
      currency={currency}
      locale={locale}
      showsPaid={showsPaid}
      afterDue={afterDue}
      afterPaid={afterPaid}
    />
  );
}
