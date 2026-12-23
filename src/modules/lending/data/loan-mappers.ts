import "server-only";
import type {
  Loan as LoanRow,
  LoanRepayment as LoanRepaymentRow,
  Prisma,
} from "@/generated/prisma/client";
import { toAmountMinor } from "@/modules/expenses/data/expense-mappers";
import { toCalendarDate, toUtcDate } from "@/shared/lib/date";
import type { Loan, NewLoan } from "../domain/loan";

export type LoanRowWithRepayments = LoanRow & {
  repayments: LoanRepaymentRow[];
};

/** Repayments oldest first, so a loan's history reads in order. */
export const REPAYMENTS_IN_ORDER = {
  repayments: { orderBy: [{ paidOn: "asc" }, { createdAt: "asc" }] },
} satisfies Prisma.LoanInclude;

export function toLoan(row: LoanRowWithRepayments): Loan {
  return {
    id: row.id,
    person: row.person,
    amountMinor: toAmountMinor(row.amountMinor),
    lentOn: toCalendarDate(row.lentOn),
    backBy: row.backBy ? toCalendarDate(row.backBy) : null,
    note: row.note,
    repayments: row.repayments.map((repayment) => ({
      id: repayment.id,
      amountMinor: toAmountMinor(repayment.amountMinor),
      paidOn: toCalendarDate(repayment.paidOn),
    })),
    writeOff:
      row.writtenOffOn && row.writtenOffMinor !== null
        ? {
            on: toCalendarDate(row.writtenOffOn),
            amountMinor: toAmountMinor(row.writtenOffMinor),
          }
        : null,
  };
}

/** The columns of a loan, ready to write. */
export function loanColumns(loan: NewLoan) {
  return {
    person: loan.person,
    amountMinor: BigInt(loan.amountMinor),
    lentOn: toUtcDate(loan.lentOn),
    backBy: loan.backBy ? toUtcDate(loan.backBy) : null,
    note: loan.note,
  };
}
