import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { toMonthColumn } from "@/modules/expenses/data/expense-mappers";
import { toUtcDate, type CalendarDate } from "@/shared/lib/date";
import { monthKeyOf } from "@/shared/lib/month";
import {
  canWriteOff,
  checkLoanEdit,
  checkRepayment,
  owedMinor,
  type Loan,
  type LoanEditError,
  type NewLoan,
  type RepaymentError,
} from "../domain/loan";
import type { NewRepayment, WriteOffCategory } from "../domain/loan-form";
import { loanColumns, REPAYMENTS_IN_ORDER, toLoan } from "./loan-mappers";

type Transaction = Prisma.TransactionClient;

/** A loan of the user's that isn't deleted. */
const activeLoan = (userId: string, loanId: string) => ({
  id: loanId,
  userId,
  deletedAt: null,
});

/**
 * Locks the loan's row until the transaction ends, then reads it. Two changes made at
 * once (say, two repayments) are checked one after the other, so together they can
 * never pay back more than was owed. A no-op update takes the lock without raw SQL.
 */
async function lockLoan(
  transaction: Transaction,
  userId: string,
  loanId: string,
): Promise<Loan | null> {
  const { count } = await transaction.loan.updateMany({
    where: activeLoan(userId, loanId),
    data: { updatedAt: new Date() },
  });
  if (count === 0) {
    return null;
  }
  const row = await transaction.loan.findUniqueOrThrow({
    where: { id: loanId },
    include: REPAYMENTS_IN_ORDER,
  });
  return toLoan(row);
}

/**
 * The user's loans lent on or before `until`, settled or not, leaving out deleted ones.
 * Which of them a month shows is the domain's call.
 */
export async function listLoansLentBy(
  userId: string,
  until: CalendarDate,
): Promise<Loan[]> {
  const rows = await db.loan.findMany({
    where: { userId, deletedAt: null, lentOn: { lte: toUtcDate(until) } },
    include: REPAYMENTS_IN_ORDER,
    orderBy: [{ lentOn: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toLoan);
}

export async function findLoan(
  userId: string,
  loanId: string,
): Promise<Loan | null> {
  const row = await db.loan.findFirst({
    where: activeLoan(userId, loanId),
    include: REPAYMENTS_IN_ORDER,
  });
  return row ? toLoan(row) : null;
}

/** People the user has lent to before, most recent first, each once. */
export async function listLoanPeople(
  userId: string,
  limit = 6,
): Promise<string[]> {
  const rows = await db.loan.findMany({
    where: { userId, deletedAt: null },
    select: { person: true },
    orderBy: { lentOn: "desc" },
    distinct: ["person"],
    take: limit,
  });
  return rows.map((row) => row.person);
}

export async function createLoan(userId: string, loan: NewLoan): Promise<Loan> {
  const row = await db.loan.create({
    data: { userId, ...loanColumns(loan) },
    include: REPAYMENTS_IN_ORDER,
  });
  return toLoan(row);
}

export type LoanChangeResult<Error extends string> =
  { ok: true } | { ok: false; error: Error | "not-found" };

export async function updateLoan(
  userId: string,
  loanId: string,
  changes: NewLoan,
): Promise<LoanChangeResult<LoanEditError>> {
  return db.$transaction(async (transaction) => {
    const loan = await lockLoan(transaction, userId, loanId);
    if (!loan) {
      return { ok: false, error: "not-found" };
    }
    const error = checkLoanEdit(loan, changes);
    if (error) {
      return { ok: false, error };
    }
    await transaction.loan.update({
      where: { id: loanId },
      data: loanColumns(changes),
    });
    return { ok: true };
  });
}

/** Hides the loan until it's restored; it can be brought back with Undo. */
export async function deleteLoan(
  userId: string,
  loanId: string,
): Promise<boolean> {
  const { count } = await db.loan.updateMany({
    where: activeLoan(userId, loanId),
    data: { deletedAt: new Date() },
  });
  return count > 0;
}

export async function restoreLoan(
  userId: string,
  loanId: string,
): Promise<boolean> {
  const { count } = await db.loan.updateMany({
    where: { id: loanId, userId, deletedAt: { not: null } },
    data: { deletedAt: null },
  });
  return count > 0;
}

export async function addRepayment(
  userId: string,
  loanId: string,
  repayment: NewRepayment,
  today: CalendarDate,
): Promise<
  | { ok: true; repaymentId: string }
  | { ok: false; error: RepaymentError | "not-found" }
> {
  return db.$transaction(async (transaction) => {
    const loan = await lockLoan(transaction, userId, loanId);
    if (!loan) {
      return { ok: false, error: "not-found" };
    }
    const error = checkRepayment(loan, repayment, today);
    if (error) {
      return { ok: false, error };
    }
    const row = await transaction.loanRepayment.create({
      data: {
        loanId,
        amountMinor: BigInt(repayment.amountMinor),
        paidOn: toUtcDate(repayment.paidOn),
      },
    });
    return { ok: true, repaymentId: row.id };
  });
}

/**
 * Removes a repayment, e.g. to undo one logged by mistake. Not once the loan was written
 * off: the write-off settled exactly what was left after it.
 */
export async function removeRepayment(
  userId: string,
  repaymentId: string,
): Promise<boolean> {
  const { count } = await db.loanRepayment.deleteMany({
    where: {
      id: repaymentId,
      loan: { userId, deletedAt: null, writtenOffOn: null },
    },
  });
  return count > 0;
}

/**
 * Records what's still owed as an expense (paid today, in `category`) and marks the
 * loan settled, in one transaction so the loan and the expense always agree.
 */
export async function writeOffLoan(
  userId: string,
  loanId: string,
  category: WriteOffCategory,
  today: CalendarDate,
): Promise<
  | { ok: true; amountMinor: number }
  | { ok: false; error: "settled" | "not-found" }
> {
  return db.$transaction(async (transaction) => {
    const loan = await lockLoan(transaction, userId, loanId);
    if (!loan) {
      return { ok: false, error: "not-found" };
    }
    if (!canWriteOff(loan, today)) {
      return { ok: false, error: "settled" };
    }
    const amountMinor = owedMinor(loan, today);
    const expense = await transaction.expense.create({
      data: {
        userId,
        name: `Loan to ${loan.person}, written off`,
        category,
        amountMinor: BigInt(amountMinor),
        date: toUtcDate(today),
        month: toMonthColumn(monthKeyOf(today)),
        paidOn: toUtcDate(today),
      },
    });
    await transaction.loan.update({
      where: { id: loanId },
      data: {
        writtenOffOn: toUtcDate(today),
        writtenOffMinor: BigInt(amountMinor),
        writeOffExpenseId: expense.id,
      },
    });
    return { ok: true, amountMinor };
  });
}

/** Takes a write-off back: the loan is owed again and its expense is removed. */
export async function undoWriteOff(
  userId: string,
  loanId: string,
): Promise<boolean> {
  return db.$transaction(async (transaction) => {
    const loan = await transaction.loan.findFirst({
      where: { ...activeLoan(userId, loanId), writtenOffOn: { not: null } },
      select: { writeOffExpenseId: true },
    });
    if (!loan) {
      return false;
    }
    await transaction.loan.update({
      where: { id: loanId },
      data: {
        writtenOffOn: null,
        writtenOffMinor: null,
        writeOffExpenseId: null,
      },
    });
    if (loan.writeOffExpenseId) {
      await transaction.expense.deleteMany({
        where: { id: loan.writeOffExpenseId, userId },
      });
    }
    return true;
  });
}
