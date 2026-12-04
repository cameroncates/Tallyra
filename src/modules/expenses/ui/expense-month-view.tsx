import { ReceiptText } from "lucide-react";
import type { CalendarDate } from "@/shared/lib/date";
import { createDateFormatter, type DateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter, type MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, nextMonthKey } from "@/shared/lib/month";
import { EmptyState } from "@/shared/ui/empty-state";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { MonthCompletionSummary } from "../application/get-month-completion";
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
import {
  currentWorkingMonth,
  monthActions,
  previewCompletion,
  type CompletionPreview,
  type MonthAction,
  type MonthProgress,
} from "../domain/month-completion";
import { expensesHref } from "../domain/routes";
import { AddExpenseButton, ExpenseEditorProvider } from "./expense-editor";
import { CompactExpenseList } from "./compact-expense-list";
import { ExpenseFilters } from "./expense-filters";
import { ExpenseViewToggle } from "./expense-view-toggle";
import { ExpenseRow } from "./expense-row";
import { ExpenseSummaryCard } from "./expense-summary-card";
import { CompletedBadge, MonthCompletedNote } from "./month-completed-note";
import {
  carriedSummary,
  completeMonthDetail,
  completeMonthLaterDetail,
  reopenMonthDetail,
} from "./month-completion-copy";
import { MonthOptions, type MonthOption } from "./month-options";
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
  locale: string;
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
  /** The calendar month and the last month the person completed. */
  progress: MonthProgress;
  /** How this month was completed, if it was. */
  completion: MonthCompletionSummary | null;
  /** The last completed month's completion, which "Reopen" describes. */
  lastCompletion: MonthCompletionSummary | null;
  /** What completing the missed month would do, when there is one. */
  missedMonthPreview: CompletionPreview | null;
  locale: string;
}

function monthNamesOf(month: string, locale: string) {
  return {
    month: formatMonthLabel(month, locale, "monthOnly"),
    nextMonth: formatMonthLabel(nextMonthKey(month), locale, "monthOnly"),
  };
}

/** The Month options menu's choices, each explaining exactly what it will do. */
function monthOptionsFor(
  actions: MonthAction[],
  context: {
    viewedMonth: ExpenseMonth["month"];
    expenses: ExpenseMonth["expenses"];
    lastCompletion: MonthCompletionSummary | null;
    missedMonthPreview: CompletionPreview | null;
    money: MoneyFormatter;
    locale: string;
  },
): MonthOption[] {
  return actions.map((action) => {
    const names = monthNamesOf(action.month, context.locale);
    if (action.kind === "reopen") {
      return {
        kind: "reopen",
        month: action.month,
        title: `Reopen ${names.month}`,
        detail: reopenMonthDetail(
          names,
          context.lastCompletion?.returnableCount ?? 0,
          action.changesCurrentMonth,
        ),
        available: true,
        names,
      };
    }
    // Besides the month on screen, only the missed month can be completed.
    const preview =
      action.month === context.viewedMonth
        ? previewCompletion(context.expenses)
        : context.missedMonthPreview;
    return {
      kind: "complete",
      month: action.month,
      title: `Complete ${names.month}`,
      detail:
        action.available && preview
          ? completeMonthDetail(
              names,
              preview,
              context.money.format(preview.carriedAmountMinor),
              action.changesCurrentMonth,
            )
          : completeMonthLaterDetail(names.month),
      available: action.available,
      names,
    };
  });
}

/** Pure presentation of one month. Formatters are built once here and shared by every row. */
export function ExpenseMonthView({
  data,
  suggestions,
  view,
  filter,
  today,
  progress,
  completion,
  lastCompletion,
  missedMonthPreview,
  locale,
}: ExpenseMonthViewProps) {
  const currentMonth = currentWorkingMonth(
    progress.calendarMonth,
    progress.lastCompletedMonth,
  );
  const money = createMoneyFormatter(data.currency, locale);
  const dates = createDateFormatter(locale);
  const summary = summarizeExpenses(data.expenses);
  const filtered = filterExpenses(data.expenses, filter);
  const groups = groupExpenses(filtered);
  const isEmptyMonth = data.expenses.length === 0;
  const isFilteredEmpty = groups.due.length === 0 && groups.paid.length === 0;
  const monthOptions = monthOptionsFor(
    monthActions(data.month, progress, {
      missedMonthHasCarry: (missedMonthPreview?.carriedCount ?? 0) > 0,
    }),
    {
      viewedMonth: data.month,
      expenses: data.expenses,
      lastCompletion,
      missedMonthPreview,
      money,
      locale,
    },
  );
  const nextMonthName = monthNamesOf(data.month, locale).nextMonth;
  const completedNote = completion ? (
    <MonthCompletedNote
      completedOn={dates.formatShort(completion.completedOn)}
      carried={carriedSummary(
        nextMonthName,
        completion.carriedCount,
        money.format(completion.carriedAmountMinor),
      )}
      nextMonthName={nextMonthName}
      nextMonthHref={expensesHref({ month: nextMonthKey(data.month) })}
    />
  ) : null;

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
            badge={completion ? <CompletedBadge /> : null}
          />
          <div className="flex items-center gap-2">
            {monthOptions.length > 0 ? (
              <MonthOptions
                monthLabel={formatMonthLabel(data.month, locale)}
                options={monthOptions}
              />
            ) : null}
            <div className="hidden md:block">
              <AddExpenseButton placement="inline" />
            </div>
          </div>
        </div>

        {isEmptyMonth ? (
          <>
            {completedNote}
            <EmptyState
              icon={ReceiptText}
              title={`No expenses in ${formatMonthLabel(data.month, locale, "monthOnly")}`}
              description="Log rent, bills and everyday spending. Recurring bills will fill in each new month automatically."
              action={<AddExpenseButton placement="inline" />}
            />
          </>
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

            {completedNote}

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
                  locale={locale}
                />
              ) : (
                <>
                  <ExpenseGroup
                    title="Still due"
                    expenses={groups.due}
                    today={today}
                    money={money}
                    dates={dates}
                    locale={locale}
                  />
                  <ExpenseGroup
                    title="Paid"
                    expenses={groups.paid}
                    today={today}
                    money={money}
                    dates={dates}
                    locale={locale}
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
