import type { DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, monthKeyOf } from "@/shared/lib/month";
import {
  loanCount,
  type LendingMonth,
  type LoanLine,
  type SettledLine,
} from "../domain/lending-month";
import { EditLoanButton, LogRepaymentButton } from "./loan-editor";

interface Formatters {
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

const ROW_CLASS_NAME =
  "bg-surface relative flex min-h-[46px] items-center gap-1 pr-1.5 pl-1";
const ROW_BUTTON_CLASS_NAME =
  "hover:bg-surface-muted/60 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left transition-colors";

/**
 * Where a loan stands, in a few words. A narrow list (a phone, or one column of the
 * board) only shows it when it needs attention, so the name keeps its room.
 */
function LoanStatus({
  line,
  formatters,
}: {
  line: LoanLine;
  formatters: Formatters;
}) {
  const { money, dates } = formatters;
  const { loan } = line;
  if (line.status !== "owed") {
    return (
      <span className="text-muted shrink-0 text-xs">
        {line.status === "repaid" ? "Repaid" : "Written off"}
      </span>
    );
  }
  if (line.pastBackBy && loan.backBy) {
    return (
      <span className="text-attention shrink-0 text-xs font-medium">
        Past {dates.formatShort(loan.backBy)}
      </span>
    );
  }
  return (
    <span className="text-muted hidden shrink-0 text-xs @lg:inline">
      {money.formatShort(line.repaidMinor)} of{" "}
      {money.formatShort(loan.amountMinor)} back
    </span>
  );
}

function CompactLoanRow({
  line,
  isEarlier,
  formatters,
}: {
  line: LoanLine;
  isEarlier: boolean;
  formatters: Formatters;
}) {
  const { money, locale } = formatters;
  const { loan } = line;
  const isOwed = line.status === "owed";

  return (
    <li className={ROW_CLASS_NAME}>
      <EditLoanButton loan={loan} className={ROW_BUTTON_CLASS_NAME}>
        <span className="text-ink min-w-0 truncate text-[15px] font-medium">
          {loan.person}
        </span>
        {isEarlier ? (
          <span className="bg-surface-muted text-ink-soft hidden shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap @sm:inline">
            From {formatMonthLabel(monthKeyOf(loan.lentOn), locale, "short")}
          </span>
        ) : null}
        <span className="flex-1" />
        <LoanStatus line={line} formatters={formatters} />
        <span
          className={`min-w-[4.75rem] shrink-0 text-right text-[15px] font-semibold tabular-nums ${isOwed ? "text-tone-sky" : "text-ink-soft"}`}
        >
          {money.formatShort(isOwed ? line.owedMinor : loan.amountMinor)}
        </span>
      </EditLoanButton>
      {isOwed ? (
        <span className="shrink-0 pl-1">
          <LogRepaymentButton loan={loan} compact />
        </span>
      ) : null}
    </li>
  );
}

function SettledRow({
  line,
  formatters,
}: {
  line: SettledLine;
  formatters: Formatters;
}) {
  const { money, dates } = formatters;
  const { loan, status, settledOn } = line;
  return (
    <li className={ROW_CLASS_NAME}>
      <EditLoanButton loan={loan} className={ROW_BUTTON_CLASS_NAME}>
        <span className="text-ink-soft min-w-0 truncate text-[15px] font-medium">
          {loan.person}
        </span>
        <span className="flex-1" />
        <span
          className={`shrink-0 text-xs ${status === "repaid" ? "text-accent font-medium" : "text-muted"}`}
        >
          {status === "repaid" ? "Repaid" : "Written off"} ·{" "}
          {dates.formatShort(settledOn)}
        </span>
        <span className="text-ink-soft min-w-[4.75rem] shrink-0 text-right text-[15px] font-semibold tabular-nums">
          {money.formatShort(loan.amountMinor)}
        </span>
      </EditLoanButton>
    </li>
  );
}

/** Which loans a list shows: all of them, only those still owed, or only settled ones. */
export type CompactLentPart = "all" | "owed" | "settled";

const TITLES: Readonly<Record<CompactLentPart, string>> = {
  all: "Lent",
  owed: "Lent",
  settled: "Lent, settled",
};

interface CompactLentListProps extends Formatters {
  lending: LendingMonth;
  part?: CompactLentPart;
  /**
   * True for a card of its own; false for a section inside the checklist, which frames
   * it like Still due and Paid (one shared card on phones, a card each from md up).
   */
  framed?: boolean;
}

/**
 * The compact view's Lent list: one line per loan. Beside the checklist, loans still
 * owed sit under Still due and settled ones under Paid, so each column reads as one.
 */
export function CompactLentList({
  lending,
  money,
  dates,
  locale,
  part = "all",
  framed = true,
}: CompactLentListProps) {
  const formatters = { money, dates, locale };
  const showsOwed = part !== "settled";
  const showsSettled = part !== "owed";
  const isOwed = (line: LoanLine) => line.status === "owed";
  const owedThisMonth = lending.lentThisMonth.filter(isOwed);
  const settledThisMonth = lending.lentThisMonth.filter(
    (line) => !isOwed(line),
  );
  const owedCount = owedThisMonth.length + lending.owedFromEarlier.length;
  const settledCount =
    settledThisMonth.length + lending.settledThisMonth.length;
  if ((showsOwed ? owedCount : 0) + (showsSettled ? settledCount : 0) === 0) {
    return null;
  }
  // The whole list counts like the Lent filter does; each column part counts its own rows.
  const count =
    part === "all"
      ? loanCount(lending)
      : part === "owed"
        ? owedCount
        : settledCount;
  const titleId = `compact-lent-${part}-title`;

  return (
    <section
      aria-labelledby={titleId}
      className={
        // A size container: rows show more detail when the list itself is wide.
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
          {TITLES[part]} <span className="font-medium">· {count}</span>
          <span className="sr-only">, not counted as spent</span>
        </span>
        {showsOwed && lending.owedMinor > 0 ? (
          <span className="text-tone-sky">
            {money.format(lending.owedMinor)} owed to you
          </span>
        ) : null}
      </h3>
      <ul
        aria-label={TITLES[part]}
        className="divide-surface-muted flex flex-col divide-y"
      >
        {showsOwed
          ? [
              ...owedThisMonth.map((line) => ({ line, isEarlier: false })),
              ...lending.owedFromEarlier.map((line) => ({
                line,
                isEarlier: true,
              })),
            ].map(({ line, isEarlier }) => (
              <CompactLoanRow
                key={line.loan.id}
                line={line}
                isEarlier={isEarlier}
                formatters={formatters}
              />
            ))
          : null}
        {showsSettled ? (
          <>
            {settledThisMonth.map((line) => (
              <CompactLoanRow
                key={line.loan.id}
                line={line}
                isEarlier={false}
                formatters={formatters}
              />
            ))}
            {lending.settledThisMonth.map((line) => (
              <SettledRow
                key={line.loan.id}
                line={line}
                formatters={formatters}
              />
            ))}
          </>
        ) : null}
      </ul>
    </section>
  );
}
