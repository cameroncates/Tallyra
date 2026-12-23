import { ArrowDownLeft, Repeat, Tally1 } from "lucide-react";
import {
  CarriedTag,
  carriedFromLabel,
} from "@/modules/expenses/ui/carried-tag";
import { EXPENSE_ROW_COLUMNS_CLASS_NAME } from "@/modules/expenses/ui/expense-row";
import { formatCount } from "@/shared/lib/count";
import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { incomeStatus, type Income } from "../domain/income";
import type { IncomeMonth } from "../domain/income-month";
import { EditIncomeButton } from "./income-editor";
import {
  INCOME_STATUS_PILL_CLASS_NAMES,
  incomeStatusLabel,
  incomeStatusLine,
} from "./income-status";
import { MarkReceivedButton } from "./mark-received-button";

/**
 * From md up, the expense rows' columns (icon, name, date, status, amount, and room for
 * the button), so income lines up with the expenses above it.
 */
const INCOME_COLUMNS_CLASS_NAME = EXPENSE_ROW_COLUMNS_CLASS_NAME;

interface Formatters {
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

/** The green tile with an arrow coming in: the opposite of Lent's arrow going out. */
export function IncomeIcon() {
  return (
    <span className="bg-tone-green-soft text-tone-green flex size-10 shrink-0 items-center justify-center rounded-xl">
      <ArrowDownLeft className="size-5" aria-hidden="true" />
    </span>
  );
}

/** "Recurring" or "One-time"; both carry an icon so their words line up. */
function KindLabel({ income }: { income: Income }) {
  const recurring = income.recurringIncomeId !== null;
  const Icon = recurring ? Repeat : Tally1;
  return (
    <span className="text-muted hidden items-center gap-1.5 text-[13px] md:flex">
      <Icon className="size-3.5" aria-hidden="true" />
      {recurring ? "Recurring" : "One-time"}
    </span>
  );
}

/** The line under the name on phones, e.g. "Expected Dec 28" or "Received Dec 1". */
function StatusLine({ income, today, dates }: { income: Income } & Formatters) {
  const { text, late } = incomeStatusLine(income, today, dates);
  return (
    <span className={late ? "text-attention font-medium" : "text-muted"}>
      {text}
    </span>
  );
}

function IncomeRow({
  income,
  formatters,
}: {
  income: Income;
  formatters: Formatters;
}) {
  const { today, money, dates, locale } = formatters;
  const status = incomeStatus(income, today);
  const isReceived = income.receivedOn !== null;
  const carriedFrom = carriedFromLabel(income, locale);

  return (
    <li className="relative">
      <EditIncomeButton
        income={income}
        className={`hover:bg-surface-muted/60 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 md:min-h-17 md:px-5 md:py-2 ${INCOME_COLUMNS_CLASS_NAME}`}
      >
        <IncomeIcon />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="text-ink truncate text-[15px] font-semibold">
              {income.name}
            </span>
            {carriedFrom ? <CarriedTag label={carriedFrom} /> : null}
          </span>
          <span className="text-[13px] md:hidden">
            <StatusLine income={income} {...formatters} />
          </span>
          <KindLabel income={income} />
        </span>
        <span className="text-ink-soft hidden text-sm tabular-nums md:block">
          {dates.formatShort(income.date)}
        </span>
        <span className="hidden md:block">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap ${INCOME_STATUS_PILL_CLASS_NAMES[status.kind]}`}
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-current"
            />
            {incomeStatusLabel(status, dates)}
          </span>
        </span>
        <span className="flex flex-col items-end gap-1.5">
          <span className="text-ink font-semibold tabular-nums">
            {money.format(income.amountMinor)}
          </span>
          {/* Room for the button, which sits over this spot outside the row's button. */}
          <span aria-hidden="true" className="h-7 md:hidden" />
        </span>
        {/* The button's column from md up; the button sits over it. */}
        <span aria-hidden="true" className="hidden md:block" />
      </EditIncomeButton>
      <span className="absolute right-4 bottom-3 md:top-1/2 md:right-5 md:bottom-auto md:-translate-y-1/2">
        <MarkReceivedButton
          incomeId={income.id}
          incomeName={income.name}
          markAs={isReceived ? "notReceived" : "received"}
        />
      </span>
    </li>
  );
}

interface IncomeCardProps extends Formatters {
  income: IncomeMonth;
}

/** The month's income, with what came in so far against what it expects. */
export function IncomeCard({ income, ...formatters }: IncomeCardProps) {
  if (income.incomes.length === 0) {
    return null;
  }
  const { money } = formatters;
  const allReceived = income.expectedMinor === 0;

  return (
    <section
      aria-labelledby="income-card-title"
      className="border-border bg-surface overflow-hidden rounded-2xl border"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 pt-4 pb-3 md:px-5">
        <span className="flex items-baseline gap-2.5">
          <h3
            id="income-card-title"
            className="font-display text-[17px] font-semibold tracking-tight"
          >
            Income
          </h3>
          <span className="text-muted text-[13px]">
            {formatCount(income.incomes.length, "entry", "entries")}
          </span>
        </span>
        <span className="text-muted text-[13px]">
          <span className="font-display text-tone-green text-base font-semibold tabular-nums">
            {money.format(income.receivedMinor)}
          </span>{" "}
          {allReceived
            ? "received"
            : `of ${money.format(income.totalMinor)} received`}
        </span>
      </header>
      <div
        aria-hidden="true"
        className={`border-border/70 bg-surface-muted/40 text-muted hidden border-y px-5 py-2 text-xs font-semibold ${INCOME_COLUMNS_CLASS_NAME}`}
      >
        <span />
        <span>Income</span>
        <span>Expected on</span>
        <span>Status</span>
        <span className="text-right">Amount</span>
        <span />
      </div>
      <ul className="divide-border/70 border-border/70 divide-y border-t md:border-t-0">
        {income.incomes.map((entry) => (
          <IncomeRow key={entry.id} income={entry} formatters={formatters} />
        ))}
      </ul>
    </section>
  );
}
