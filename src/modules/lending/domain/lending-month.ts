import { addDays, type CalendarDate } from "@/shared/lib/date";
import { sumMinorUnits } from "@/shared/lib/money";
import {
  firstDayOfMonth,
  lastDayOfMonth,
  monthKeyOf,
  type MonthKey,
} from "@/shared/lib/month";
import {
  isPastBackBy,
  lastRepayment,
  loanStatus,
  owedMinor,
  repaidMinor,
  type Loan,
  type LoanStatus,
  type Repayment,
} from "./loan";

/** A loan as one month shows it, worked out as of that month's end. */
export interface LoanLine {
  loan: Loan;
  repaidMinor: number;
  owedMinor: number;
  status: LoanStatus;
  lastRepayment: Repayment | null;
  /** Still owed after the date they said they'd pay it back. */
  pastBackBy: boolean;
}

/** An earlier loan that was settled during the month: repaid in full, or written off. */
export interface SettledLine {
  loan: Loan;
  status: Exclude<LoanStatus, "owed">;
  settledOn: CalendarDate;
  /** Paid back during the month itself. */
  receivedMinor: number;
}

export interface LendingMonth {
  /** Lent during the month, whatever has happened since. */
  lentThisMonth: LoanLine[];
  /** Lent before the month and still owed at its end: a loan shows until it's settled. */
  owedFromEarlier: LoanLine[];
  settledThisMonth: SettledLine[];
  /** Lent during the month. Never part of what was spent. */
  lentMinor: number;
  /** Still owed at the month's end, across every loan it shows. */
  owedMinor: number;
}

function lineOf(loan: Loan, asOf: CalendarDate, today: CalendarDate): LoanLine {
  return {
    loan,
    repaidMinor: repaidMinor(loan, asOf),
    owedMinor: owedMinor(loan, asOf),
    status: loanStatus(loan, asOf),
    lastRepayment: lastRepayment(loan, asOf),
    // Judged as of today in the current month, never later than the month's end.
    pastBackBy: isPastBackBy(loan, today < asOf ? today : asOf),
  };
}

function settledOnOf(loan: Loan, asOf: CalendarDate): CalendarDate {
  const status = loanStatus(loan, asOf);
  return status === "writtenOff" && loan.writeOff
    ? loan.writeOff.on
    : (lastRepayment(loan, asOf)?.paidOn ?? asOf);
}

const byLentOnThenPerson = (a: Loan, b: Loan) =>
  a.lentOn.localeCompare(b.lentOn) || a.person.localeCompare(b.person);

/**
 * What a month's Lent card shows. Everything is worked out as of the month's end, so a
 * past month keeps showing what was owed back then, and each repayment counts in the
 * month it arrived.
 */
export function lendingMonth(
  loans: readonly Loan[],
  month: MonthKey,
  today: CalendarDate,
): LendingMonth {
  const start = firstDayOfMonth(month);
  const end = lastDayOfMonth(month);
  const dayBefore = addDays(start, -1);
  const sorted = [...loans].sort(byLentOnThenPerson);

  const lentThisMonth = sorted
    .filter((loan) => monthKeyOf(loan.lentOn) === month)
    .map((loan) => lineOf(loan, end, today));
  const earlier = sorted.filter((loan) => loan.lentOn < start);
  const owedFromEarlier = earlier
    .filter((loan) => owedMinor(loan, end) > 0)
    .map((loan) => lineOf(loan, end, today));
  const settledThisMonth: SettledLine[] = earlier
    .filter(
      (loan) => owedMinor(loan, dayBefore) > 0 && owedMinor(loan, end) === 0,
    )
    .map((loan) => ({
      loan,
      status: loanStatus(loan, end) as SettledLine["status"],
      settledOn: settledOnOf(loan, end),
      receivedMinor: repaidMinor(loan, end) - repaidMinor(loan, dayBefore),
    }));

  return {
    lentThisMonth,
    owedFromEarlier,
    settledThisMonth,
    lentMinor: sumMinorUnits(
      lentThisMonth.map((line) => line.loan.amountMinor),
    ),
    owedMinor: sumMinorUnits(
      [...lentThisMonth, ...owedFromEarlier].map((line) => line.owedMinor),
    ),
  };
}

/** How many loans the month shows as its own: lent in it, or still owed from before. */
export function loanCount(month: LendingMonth): number {
  return month.lentThisMonth.length + month.owedFromEarlier.length;
}

/** Whether the month has anything to do with lending at all. */
export function hasLending(month: LendingMonth): boolean {
  return loanCount(month) > 0 || month.settledThisMonth.length > 0;
}
