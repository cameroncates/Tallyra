import { ReceiptText } from "lucide-react";
import type { CalendarDate } from "@/shared/lib/date";
import { createDateFormatter, type DateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter, type MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, type MonthKey } from "@/shared/lib/month";
import { EmptyState } from "@/shared/ui/empty-state";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { Expense } from "../domain/expense";
import type { ExpenseSuggestion } from "../domain/expense-suggestions";
import type { ExpenseView } from "../domain/expense-view";
import {
  defaultExpenseDate,
  filterExpenses,
  groupExpenses,
  showsPaidExpenses,
  summarizeExpenses,
  type ExpenseFilter,
} from "../domain/expense-month";
import { AddExpenseButton, ExpenseEditorProvider } from "./expense-editor";
import { CompactExpenseList } from "./compact-expense-list";
import { ExpenseFilters } from "./expense-filters";
import { ExpenseViewToggle } from "./expense-view-toggle";
import { ExpenseRow } from "./expense-row";
import { ExpenseSummaryCard } from "./expense-summary-card";
import { MonthSwitcher } from "./month-switcher";

const FILTERED_EMPTY_MESSAGES: Readonly<Record<ExpenseFilter, string>> = {
  all: "Nothing here yet.",
  unpaid: "Nothing left to pay this month.",
  recurring: "No recurring bills this month.",
};

interface ExpenseGroupProps {
  title: string;
  expenses: Expense[];
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
}

function ExpenseGroup({ title, expenses, ...rowProps }: ExpenseGroupProps) {
  if (expenses.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-muted px-1 text-[13px] font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2.5">
        {expenses.map((expense) => (
          <ExpenseRow key={expense.id} expense={expense} {...rowProps} />
        ))}
      </ul>
    </section>
  );
}

interface ExpenseMonthViewProps {
  data: ExpenseMonth;
  /** Names used before, offered while typing a new expense's name. */
  suggestions: ExpenseSuggestion[];
  /** Roomy rows or the compact checklist, as chosen on this device. */
  view: ExpenseView;
  filter: ExpenseFilter;
  today: CalendarDate;
  currentMonth: MonthKey;
  locale: string;
}

/** Pure presentation of one month. Formatters are built once here and shared by every row. */
export function ExpenseMonthView({
  data,
  suggestions,
  view,
  filter,
  today,
  currentMonth,
  locale,
}: ExpenseMonthViewProps) {
  const money = createMoneyFormatter(data.currency, locale);
  const dates = createDateFormatter(locale);
  const summary = summarizeExpenses(data.expenses);
  const filtered = filterExpenses(data.expenses, filter);
  const groups = groupExpenses(filtered);
  const isEmptyMonth = data.expenses.length === 0;
  const isFilteredEmpty = groups.due.length === 0 && groups.paid.length === 0;

  return (
    <ExpenseEditorProvider
      currency={data.currency}
      locale={locale}
      defaultDate={defaultExpenseDate(data.month, today)}
      today={today}
      suggestions={suggestions}
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MonthSwitcher
            month={data.month}
            currentMonth={currentMonth}
            filter={filter}
            locale={locale}
          />
          <div className="hidden md:block">
            <AddExpenseButton placement="inline" />
          </div>
        </div>

        {isEmptyMonth ? (
          <EmptyState
            icon={ReceiptText}
            title={`No expenses in ${formatMonthLabel(data.month, locale, "monthOnly")}`}
            description="Log rent, bills and everyday spending. Recurring bills will fill in each new month automatically."
            action={<AddExpenseButton placement="inline" />}
          />
        ) : (
          <>
            <ExpenseSummaryCard
              summary={summary}
              money={money}
              periodLabel={
                data.month === currentMonth
                  ? "this month"
                  : `in ${formatMonthLabel(data.month, locale)}`
              }
            />

            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <ExpenseFilters
                  month={data.month}
                  active={filter}
                  unpaidCount={summary.unpaidCount}
                />
                <ExpenseViewToggle view={view} />
              </div>

              {isFilteredEmpty ? (
                <p className="border-border text-muted rounded-2xl border border-dashed px-4 py-10 text-center text-[15px]">
                  {FILTERED_EMPTY_MESSAGES[filter]}
                </p>
              ) : view === "compact" ? (
                <CompactExpenseList
                  expenses={filtered}
                  showsPaid={showsPaidExpenses(filter)}
                  today={today}
                  money={money}
                  dates={dates}
                />
              ) : (
                <>
                  <ExpenseGroup
                    title="Still due"
                    expenses={groups.due}
                    today={today}
                    money={money}
                    dates={dates}
                  />
                  <ExpenseGroup
                    title="Paid"
                    expenses={groups.paid}
                    today={today}
                    money={money}
                    dates={dates}
                  />
                </>
              )}
            </div>
          </>
        )}
      </div>
      <AddExpenseButton placement="floating" />
    </ExpenseEditorProvider>
  );
}
