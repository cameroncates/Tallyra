import { ReceiptText } from "lucide-react";
import {
  hasIncome,
  monthBalanceMinor,
  type IncomeMonth,
} from "@/modules/income/domain/income-month";
import type { IncomeSuggestion } from "@/modules/income/domain/income-suggestions";
import {
  CompactIncomeList,
  type CompactIncomePart,
} from "@/modules/income/ui/compact-income-list";
import { IncomeCard } from "@/modules/income/ui/income-card";
import { IncomeEditorProvider } from "@/modules/income/ui/income-editor";
import {
  hasLending,
  loanCount,
  type LendingMonth,
} from "@/modules/lending/domain/lending-month";
import {
  CompactLentList,
  type CompactLentPart,
} from "@/modules/lending/ui/compact-lent-list";
import { LentCard } from "@/modules/lending/ui/lent-card";
import { LoanEditorProvider } from "@/modules/lending/ui/loan-editor";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import { createMoneyFormatter, type MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, nextMonthKey } from "@/shared/lib/month";
import { EmptyState } from "@/shared/ui/empty-state";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { MonthCompletionSummary } from "../application/get-month-completion";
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
  hasCarry,
  previewCompletion,
  type CompletionPreview,
  type MonthAction,
  type MonthProgress,
} from "../domain/month-completion";
import { expensesHref } from "../domain/routes";
import { AddMenu } from "./add-menu";
import { ExpenseEditorProvider } from "./expense-editor";
import { CompactExpenseList } from "./compact-expense-list";
import { ExpenseFilters } from "./expense-filters";
import { ExpenseGroup } from "./expense-group";
import { ExpenseViewToggle } from "./expense-view-toggle";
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
  lent: "Nothing lent or owed to you this month.",
};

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
  /** Money lent and still owed, shown beside the expenses but never counted with them. */
  lending: LendingMonth;
  /** People lent to before, offered when adding a loan. */
  loanPeople: string[];
  /** Money that came in or is expected; never mixed into what was spent. */
  income: IncomeMonth;
  /** Sources of income used before, offered when adding income. */
  incomeSuggestions: IncomeSuggestion[];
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
    incomes: IncomeMonth["incomes"];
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
          {
            expenseCount: context.lastCompletion?.returnableCount ?? 0,
            incomeCount: context.lastCompletion?.returnableIncomeCount ?? 0,
          },
          action.changesCurrentMonth,
        ),
        available: true,
        names,
      };
    }
    // Besides the month on screen, only the missed month can be completed.
    const preview =
      action.month === context.viewedMonth
        ? previewCompletion(context.expenses, context.incomes)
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
  lending,
  loanPeople,
  income,
  incomeSuggestions,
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
  const monthHasLending = hasLending(lending);
  const monthHasIncome = hasIncome(income);
  const isEmptyMonth =
    data.expenses.length === 0 && !monthHasLending && !monthHasIncome;
  const isFilteredEmpty = groups.due.length === 0 && groups.paid.length === 0;
  const showsLending =
    monthHasLending && (filter === "all" || filter === "lent");
  // Income isn't an expense, so only the unfiltered month shows it.
  const showsIncome = monthHasIncome && filter === "all";
  // A month with only loans or income in it doesn't need "Nothing here yet" above them.
  const showsFilteredEmpty =
    isFilteredEmpty &&
    filter !== "lent" &&
    !(filter === "all" && (showsLending || showsIncome));
  const showsExpenseList =
    !isFilteredEmpty && filter !== "lent" && !showsFilteredEmpty;
  /** The compact board's loans: still owed under Still due, settled under Paid. */
  const compactLending = (part: CompactLentPart) =>
    showsLending ? (
      <CompactLentList
        lending={lending}
        money={money}
        dates={dates}
        locale={locale}
        part={part}
        framed={false}
      />
    ) : null;
  /** The compact board's income: still expected under Still due, received under Paid. */
  const compactIncome = (part: CompactIncomePart) =>
    showsIncome ? (
      <CompactIncomeList
        income={income}
        today={today}
        money={money}
        dates={dates}
        locale={locale}
        part={part}
        framed={false}
      />
    ) : null;
  const incomeSection = showsIncome ? (
    view === "compact" ? (
      <CompactIncomeList
        income={income}
        today={today}
        money={money}
        dates={dates}
        locale={locale}
      />
    ) : (
      <IncomeCard
        income={income}
        today={today}
        money={money}
        dates={dates}
        locale={locale}
      />
    )
  ) : null;
  const monthName = formatMonthLabel(data.month, locale, "monthOnly");
  const lentSection = showsLending ? (
    view === "compact" ? (
      <CompactLentList
        lending={lending}
        money={money}
        dates={dates}
        locale={locale}
      />
    ) : (
      <LentCard lending={lending} money={money} dates={dates} locale={locale} />
    )
  ) : filter === "lent" ? (
    <p className="border-border text-muted rounded-2xl border border-dashed px-4 py-10 text-center text-[15px]">
      {FILTERED_EMPTY_MESSAGES.lent}
    </p>
  ) : null;
  const monthOptions = monthOptionsFor(
    monthActions(data.month, progress, {
      missedMonthHasCarry:
        missedMonthPreview !== null && hasCarry(missedMonthPreview),
    }),
    {
      viewedMonth: data.month,
      expenses: data.expenses,
      incomes: income.incomes,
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
      carried={carriedSummary(nextMonthName, {
        expenseCount: completion.carriedCount,
        amount: money.format(completion.carriedAmountMinor),
        incomeCount: completion.carriedIncomeCount,
      })}
      nextMonthName={nextMonthName}
      nextMonthHref={expensesHref({ month: nextMonthKey(data.month) })}
    />
  ) : null;

  const defaultDate = defaultExpenseDate(data.month, today);

  return (
    <ExpenseEditorProvider
      currency={data.currency}
      locale={locale}
      defaultDate={defaultDate}
      today={today}
      suggestions={suggestions}
    >
      <LoanEditorProvider
        currency={data.currency}
        locale={locale}
        defaultDate={defaultDate}
        today={today}
        people={loanPeople}
      >
        <IncomeEditorProvider
          currency={data.currency}
          locale={locale}
          defaultDate={defaultDate}
          today={today}
          suggestions={incomeSuggestions}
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
                  <AddMenu placement="inline" monthName={monthName} />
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
                  action={<AddMenu placement="inline" monthName={monthName} />}
                />
              </>
            ) : (
              <>
                <ExpenseSummaryCard
                  summary={summary}
                  money={money}
                  income={
                    monthHasIncome
                      ? {
                          receivedMinor: income.receivedMinor,
                          expectedMinor: income.expectedMinor,
                          totalMinor: income.totalMinor,
                          balanceMinor: monthBalanceMinor(
                            income,
                            summary.totalMinor,
                          ),
                        }
                      : undefined
                  }
                  periodLabel={
                    data.month === currentMonth
                      ? "this month"
                      : `in ${formatMonthLabel(data.month, locale)}`
                  }
                  monthTitle={
                    data.month === currentMonth
                      ? "This month"
                      : formatMonthLabel(data.month, locale)
                  }
                />

                {completedNote}

                <div className="flex flex-col gap-5">
                  <div className="flex items-center justify-between gap-3">
                    <ExpenseFilters
                      month={data.month}
                      active={filter}
                      unpaidCount={summary.unpaidCount}
                      loanCount={loanCount(lending)}
                    />
                    <ExpenseViewToggle view={view} />
                  </div>

                  {showsFilteredEmpty ? (
                    <p className="border-border text-muted rounded-2xl border border-dashed px-4 py-10 text-center text-[15px]">
                      {FILTERED_EMPTY_MESSAGES[filter]}
                    </p>
                  ) : null}
                  {showsExpenseList ? (
                    view === "compact" ? (
                      <CompactExpenseList
                        expenses={filtered}
                        currency={data.currency}
                        showsPaid={showsPaidExpenses(filter)}
                        today={today}
                        money={money}
                        dates={dates}
                        locale={locale}
                        afterDue={
                          <>
                            {compactIncome("expected")}
                            {compactLending("owed")}
                          </>
                        }
                        afterPaid={
                          <>
                            {compactIncome("received")}
                            {compactLending("settled")}
                          </>
                        }
                      />
                    ) : (
                      <ExpenseGroup
                        kind="due"
                        expenses={groups.due}
                        today={today}
                        money={money}
                        dates={dates}
                        locale={locale}
                      />
                    )
                  ) : null}
                  {/* In the compact board, income and loans already sit inside its columns. */}
                  {showsExpenseList && view === "compact" ? null : (
                    <>
                      {incomeSection}
                      {lentSection}
                    </>
                  )}
                  {/* Paid comes last: nothing left to do there. */}
                  {showsExpenseList && view === "comfortable" ? (
                    <ExpenseGroup
                      kind="paid"
                      expenses={groups.paid}
                      today={today}
                      money={money}
                      dates={dates}
                      locale={locale}
                    />
                  ) : null}
                </div>
              </>
            )}
          </div>
          <AddMenu placement="floating" monthName={monthName} />
        </IncomeEditorProvider>
      </LoanEditorProvider>
    </ExpenseEditorProvider>
  );
}
