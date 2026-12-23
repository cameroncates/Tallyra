import type { CalendarDate } from "@/shared/lib/date";
import { sumMinorUnits } from "@/shared/lib/money";

/** Money paid back towards a loan. */
export interface Repayment {
  id: string;
  /** Positive integer in the user's currency's minor units. */
  amountMinor: number;
  paidOn: CalendarDate;
}

/** What was still owed when the person decided it won't come back. */
export interface WriteOff {
  on: CalendarDate;
  amountMinor: number;
}

/**
 * Money lent to someone, to be paid back. It is never spending: it stays the person's
 * money until it's repaid, or written off (which then records it as an expense).
 */
export interface Loan {
  id: string;
  /** Who it was lent to, e.g. "Mother". */
  person: string;
  /** Positive integer in the user's currency's minor units. */
  amountMinor: number;
  lentOn: CalendarDate;
  /** When they said they'd pay it back, if they did. */
  backBy: CalendarDate | null;
  note: string | null;
  /** Oldest first. */
  repayments: Repayment[];
  writeOff: WriteOff | null;
}

/** What's needed to record a loan. */
export type NewLoan = Pick<
  Loan,
  "person" | "amountMinor" | "lentOn" | "backBy" | "note"
>;

export type LoanStatus = "owed" | "repaid" | "writtenOff";

/** Paid back by the end of `asOf`. */
export function repaidMinor(loan: Loan, asOf: CalendarDate): number {
  return sumMinorUnits(
    loan.repayments
      .filter((repayment) => repayment.paidOn <= asOf)
      .map((repayment) => repayment.amountMinor),
  );
}

/** Still owed at the end of `asOf`: lent, less what came back and what was written off. */
export function owedMinor(loan: Loan, asOf: CalendarDate): number {
  const writtenOff =
    loan.writeOff && loan.writeOff.on <= asOf ? loan.writeOff.amountMinor : 0;
  return loan.amountMinor - repaidMinor(loan, asOf) - writtenOff;
}

export function loanStatus(loan: Loan, asOf: CalendarDate): LoanStatus {
  if (owedMinor(loan, asOf) > 0) {
    return "owed";
  }
  return loan.writeOff && loan.writeOff.on <= asOf ? "writtenOff" : "repaid";
}

/** The latest repayment made by the end of `asOf`, if any. */
export function lastRepayment(
  loan: Loan,
  asOf: CalendarDate,
): Repayment | null {
  const made = loan.repayments.filter((repayment) => repayment.paidOn <= asOf);
  return made.reduce<Repayment | null>(
    (latest, repayment) =>
      latest === null || repayment.paidOn >= latest.paidOn ? repayment : latest,
    null,
  );
}

/** Money is still owed and the date they said they'd pay it back has passed. */
export function isPastBackBy(loan: Loan, asOf: CalendarDate): boolean {
  return (
    loan.backBy !== null && loan.backBy < asOf && owedMinor(loan, asOf) > 0
  );
}

export type RepaymentError =
  "settled" | "before-lent" | "in-future" | "too-much";

/** Why a repayment can't be logged, or null if it can. */
export function checkRepayment(
  loan: Loan,
  repayment: Pick<Repayment, "amountMinor" | "paidOn">,
  today: CalendarDate,
): RepaymentError | null {
  const owed = owedMinor(loan, today);
  if (owed <= 0) {
    return "settled";
  }
  if (repayment.paidOn < loan.lentOn) {
    return "before-lent";
  }
  if (repayment.paidOn > today) {
    return "in-future";
  }
  return repayment.amountMinor > owed ? "too-much" : null;
}

/** Only money that's still owed can be written off. */
export function canWriteOff(loan: Loan, today: CalendarDate): boolean {
  return owedMinor(loan, today) > 0;
}

export type LoanEditError =
  "below-paid-back" | "written-off" | "after-repayment";

/**
 * Why an edit to a loan can't be saved, or null if it can. Whatever already came back
 * must still fit inside the loan, and a written-off loan keeps its amount.
 */
export function checkLoanEdit(
  loan: Loan,
  changes: Pick<NewLoan, "amountMinor" | "lentOn">,
): LoanEditError | null {
  if (loan.writeOff && changes.amountMinor !== loan.amountMinor) {
    return "written-off";
  }
  const settledMinor = sumMinorUnits([
    ...loan.repayments.map((repayment) => repayment.amountMinor),
    loan.writeOff?.amountMinor ?? 0,
  ]);
  if (changes.amountMinor < settledMinor) {
    return "below-paid-back";
  }
  const firstRepayment = loan.repayments
    .map((repayment) => repayment.paidOn)
    .sort()[0];
  return firstRepayment !== undefined && changes.lentOn > firstRepayment
    ? "after-repayment"
    : null;
}
