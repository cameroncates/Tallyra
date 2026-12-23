import type { CalendarDate, DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import {
  CarriedTag,
  carriedFromLabel,
} from "@/modules/expenses/ui/carried-tag";
import type { Income } from "../domain/income";
import { partitionIncome, type IncomeMonth } from "../domain/income-month";
import { EditIncomeButton } from "./income-editor";
import { incomeStatusLine } from "./income-status";
import { MarkReceivedButton } from "./mark-received-button";

interface Formatters {
  today: CalendarDate;
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

const ROW_CLASS_NAME =
  "bg-surface relative flex min-h-[46px] items-center gap-1 pr-1.5 pl-1";
const ROW_BUTTON_CLASS_NAME =
  "hover:bg-surface-muted/60 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left transition-colors";

/** When it's due or came in, in a few words. Late income always says so. */
function RowStatus({ income, today, dates }: { income: Income } & Formatters) {
  const { text, late } = incomeStatusLine(income, today, dates);
  return (
    <span
      className={`shrink-0 text-xs ${late ? "text-attention font-medium" : "text-muted"}`}
    >
      {text}
    </span>
  );
}

function CompactIncomeRow({
  income,
  formatters,
}: {
  income: Income;
  formatters: Formatters;
}) {
  const isReceived = income.receivedOn !== null;
  const carriedFrom = carriedFromLabel(income, formatters.locale);
  return (
    <li className={ROW_CLASS_NAME}>
      <EditIncomeButton income={income} className={ROW_BUTTON_CLASS_NAME}>
        <span
          className={`min-w-0 truncate text-[15px] font-medium ${isReceived ? "text-ink-soft" : "text-ink"}`}
        >
          {income.name}
        </span>
        {carriedFrom ? <CarriedTag label={carriedFrom} /> : null}
        <span className="flex-1" />
        <RowStatus income={income} {...formatters} />
        <span
          className={`min-w-[4.75rem] shrink-0 text-right text-[15px] font-semibold tabular-nums ${isReceived ? "text-ink-soft" : "text-ink"}`}
        >
          {formatters.money.formatShort(income.amountMinor)}
        </span>
      </EditIncomeButton>
      {isReceived ? null : (
        <span className="shrink-0 pl-1">
          <MarkReceivedButton
            incomeId={income.id}
            incomeName={income.name}
            markAs="received"
          />
        </span>
      )}
    </li>
  );
}

/** Which entries a list shows: all of them, only those still expected, or only received ones. */
export type CompactIncomePart = "all" | "expected" | "received";

const TITLES: Readonly<Record<CompactIncomePart, string>> = {
  all: "Income",
  expected: "Income, expected",
  received: "Income, received",
};

interface CompactIncomeListProps extends Formatters {
  income: IncomeMonth;
  part?: CompactIncomePart;
  /**
   * True for a card of its own; false for a section inside the checklist, which frames
   * it like Still due and Paid (one shared card on phones, a card each from md up).
   */
  framed?: boolean;
}

/**
 * The compact view's income: one line per entry. Beside the checklist, income still
 * expected sits under Still due and income received under Paid, so each column reads
 * as one.
 */
export function CompactIncomeList({
  income,
  part = "all",
  framed = true,
  ...formatters
}: CompactIncomeListProps) {
  const { expected, received } = partitionIncome(income);
  const rows =
    part === "expected"
      ? expected
      : part === "received"
        ? received
        : [...expected, ...received];
  if (rows.length === 0) {
    return null;
  }
  const { money } = formatters;
  const titleId = `compact-income-${part}-title`;
  const total =
    part === "expected"
      ? `${money.format(income.expectedMinor)} expected`
      : `${money.format(income.receivedMinor)} received`;

  return (
    <section
      aria-labelledby={titleId}
      className={
        framed
          ? "border-border bg-surface @container rounded-[18px] border px-2 py-1"
          : "md:border-border md:bg-surface @container md:rounded-[18px] md:border md:px-2 md:py-1"
      }
    >
      <h3
        id={titleId}
        className="text-muted flex items-baseline justify-between gap-3 px-2 pt-2.5 pb-1 text-xs font-semibold"
      >
        <span>
          {TITLES[part]} <span className="font-medium">· {rows.length}</span>
        </span>
        <span className="text-tone-green">{total}</span>
      </h3>
      <ul
        aria-label={TITLES[part]}
        className="divide-surface-muted flex flex-col divide-y"
      >
        {rows.map((entry) => (
          <CompactIncomeRow
            key={entry.id}
            income={entry}
            formatters={formatters}
          />
        ))}
      </ul>
    </section>
  );
}
