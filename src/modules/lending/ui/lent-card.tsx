import { ArrowUpRight } from "lucide-react";
import type { DateFormatter } from "@/shared/lib/date";
import type { MoneyFormatter } from "@/shared/lib/money";
import { formatMonthLabel, monthKeyOf } from "@/shared/lib/month";
import { ProgressBar } from "@/shared/ui/progress-bar";
import type {
  LendingMonth,
  LoanLine,
  SettledLine,
} from "../domain/lending-month";
import { EditLoanButton, LogRepaymentButton } from "./loan-editor";

/** From md up, rows and the column labels share these columns. One string, so they line up. */
const LENT_COLUMNS_CLASS_NAME =
  "md:grid md:grid-cols-[2.5rem_minmax(0,1fr)_6rem_13.75rem_7rem_8.5rem] md:gap-x-4";

const PILL_CLASS_NAME =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap";

interface Formatters {
  money: MoneyFormatter;
  dates: DateFormatter;
  locale: string;
}

function SettledPill({ status }: { status: SettledLine["status"] }) {
  return status === "repaid" ? (
    <span className={`${PILL_CLASS_NAME} bg-accent-soft text-accent`}>
      Repaid
    </span>
  ) : (
    <span className={`${PILL_CLASS_NAME} bg-surface-muted text-ink-soft`}>
      Written off
    </span>
  );
}

/** "Rs 5,000 of Rs 13,000 · Dec 15", or what settled it. */
function paidBackText(line: LoanLine, { money, dates }: Formatters): string {
  const { loan } = line;
  if (line.status === "writtenOff" && loan.writeOff) {
    return `Written off ${dates.formatShort(loan.writeOff.on)}`;
  }
  if (line.status === "repaid") {
    return "Repaid in full";
  }
  if (line.repaidMinor === 0) {
    return `Nothing yet of ${money.format(loan.amountMinor)}`;
  }
  const when = line.lastRepayment
    ? ` · ${dates.formatShort(line.lastRepayment.paidOn)}`
    : "";
  return `${money.format(line.repaidMinor)} of ${money.format(loan.amountMinor)}${when}`;
}

function LoanRow({
  line,
  formatters,
}: {
  line: LoanLine;
  formatters: Formatters;
}) {
  const { money, dates } = formatters;
  const { loan } = line;
  const isOwed = line.status === "owed";
  const percentRepaid = (line.repaidMinor / loan.amountMinor) * 100;
  const backBy = loan.backBy ? dates.formatShort(loan.backBy) : null;
  const pastBackBy =
    line.pastBackBy && backBy ? (
      <span className="text-attention font-semibold">
        Past {backBy}, the date they gave
      </span>
    ) : null;

  return (
    <li className="relative">
      <EditLoanButton
        loan={loan}
        className={`hover:bg-surface-muted/60 flex w-full flex-wrap items-start gap-x-3 gap-y-2.5 px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 md:min-h-[4.75rem] md:items-center md:px-5 md:py-2.5 ${LENT_COLUMNS_CLASS_NAME}`}
      >
        <span className="bg-tone-sky-soft text-tone-sky flex size-10 shrink-0 items-center justify-center rounded-xl">
          <ArrowUpRight className="size-5" aria-hidden="true" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ink truncate text-[15px] font-semibold">
            {loan.person}
          </span>
          <span className="text-muted text-[13px]">
            {pastBackBy ?? (
              <>
                <span className="md:hidden">
                  Lent {dates.formatShort(loan.lentOn)}
                </span>
                <span className="hidden md:inline">
                  Lent {money.format(loan.amountMinor)}
                </span>
                {backBy ? ` · back by ${backBy}` : null}
              </>
            )}
          </span>
        </span>
        {/*
          Phones give progress a full-width line of its own under the name, as the last
          item of the wrapping row; wider screens give it a column instead.
        */}
        <span className="order-last flex basis-full flex-col gap-1.5 pl-[3.25rem] md:hidden">
          {isOwed ? (
            <ProgressBar
              percent={percentRepaid}
              label={`Paid back by ${loan.person}`}
            />
          ) : null}
          {/* Clear of "Log repayment", which sits over the end of this line. */}
          <span
            className={`text-ink-soft text-[13px] ${isOwed ? "pr-32" : ""}`}
          >
            {paidBackText(line, formatters)}
          </span>
        </span>
        <span className="text-ink-soft hidden text-sm tabular-nums md:block">
          {dates.formatShort(loan.lentOn)}
        </span>
        <span className="hidden flex-col gap-1.5 md:flex">
          <span className="text-ink-soft text-[13px]">
            {paidBackText(line, formatters)}
          </span>
          {isOwed ? (
            <ProgressBar
              percent={percentRepaid}
              label={`Paid back by ${loan.person}`}
            />
          ) : null}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5 md:text-right">
          {isOwed ? (
            <>
              <span className="text-tone-sky font-semibold tabular-nums">
                {money.format(line.owedMinor)}
              </span>
              <span className="text-muted text-xs md:hidden">
                of {money.format(loan.amountMinor)}
              </span>
            </>
          ) : (
            <SettledPill
              status={line.status === "repaid" ? "repaid" : "writtenOff"}
            />
          )}
        </span>
        {/* The "Log repayment" column from md up; the button sits over it. */}
        <span aria-hidden="true" className="hidden md:block" />
      </EditLoanButton>
      {isOwed ? (
        <span className="absolute right-4 bottom-3 md:top-1/2 md:right-5 md:bottom-auto md:-translate-y-1/2">
          <LogRepaymentButton loan={loan} />
        </span>
      ) : null}
    </li>
  );
}

function LoanGroup({
  title,
  lines,
  formatters,
}: {
  title: string;
  lines: LoanLine[];
  formatters: Formatters;
}) {
  if (lines.length === 0) {
    return null;
  }
  return (
    <div className="border-border/70 border-t first:border-t-0">
      <h3 className="text-muted px-4 pt-3 text-xs font-semibold md:px-5">
        {title}
      </h3>
      <ul className="divide-border/70 divide-y">
        {lines.map((line) => (
          <LoanRow key={line.loan.id} line={line} formatters={formatters} />
        ))}
      </ul>
    </div>
  );
}

function SettledRow({
  line,
  formatters,
}: {
  line: SettledLine;
  formatters: Formatters;
}) {
  const { money, dates, locale } = formatters;
  const { loan } = line;
  const lentIn = formatMonthLabel(monthKeyOf(loan.lentOn), locale, "monthOnly");
  const what =
    line.status === "repaid"
      ? `paid back ${money.format(line.receivedMinor)} on ${dates.formatShort(line.settledOn)}`
      : `${money.format(loan.writeOff?.amountMinor ?? 0)} written off on ${dates.formatShort(line.settledOn)}`;

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="text-ink font-semibold">{loan.person}</span>
      <span className="text-muted min-w-0 flex-1">
        {what} · lent in {lentIn}
      </span>
      <SettledPill status={line.status} />
    </li>
  );
}

interface LentCardProps extends Formatters {
  lending: LendingMonth;
}

/**
 * Money lent and still owed, beside the month's expenses but never counted with them.
 * A loan shows in the month it was lent and in every month after until it's settled.
 */
export function LentCard({ lending, money, dates, locale }: LentCardProps) {
  const formatters = { money, dates, locale };

  return (
    <section
      aria-labelledby="lent-card-title"
      className="border-border bg-surface overflow-hidden rounded-2xl border"
    >
      <header className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-3 md:px-5">
        <span className="flex items-baseline gap-2.5">
          <h3
            id="lent-card-title"
            className="font-display text-[17px] font-semibold tracking-tight"
          >
            Lent
          </h3>
          <span className="text-muted hidden text-[13px] sm:inline">
            Money you&apos;ll get back · not counted as spent
          </span>
        </span>
        {lending.owedMinor > 0 ? (
          <span className="font-display text-tone-sky font-semibold tabular-nums">
            {money.format(lending.owedMinor)} owed to you
          </span>
        ) : null}
      </header>
      <div
        aria-hidden="true"
        className={`border-border/70 bg-surface-muted/40 text-muted hidden border-y px-5 py-2 text-xs font-semibold ${LENT_COLUMNS_CLASS_NAME}`}
      >
        <span />
        <span>Lent to</span>
        <span>Lent on</span>
        <span>Paid back</span>
        <span className="text-right">Still owed</span>
        <span />
      </div>
      <div className="border-border/70 border-t md:border-t-0">
        <LoanGroup
          title="Lent this month"
          lines={lending.lentThisMonth}
          formatters={formatters}
        />
        <LoanGroup
          title="Still owed from earlier months"
          lines={lending.owedFromEarlier}
          formatters={formatters}
        />
      </div>
      {lending.settledThisMonth.length > 0 ? (
        <div className="border-border/70 bg-surface-muted/40 flex flex-col gap-2 border-t px-4 py-3 md:px-5">
          <h3 className="text-muted text-xs font-semibold">
            Settled this month
          </h3>
          <ul className="flex flex-col gap-2">
            {lending.settledThisMonth.map((line) => (
              <SettledRow
                key={line.loan.id}
                line={line}
                formatters={formatters}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
