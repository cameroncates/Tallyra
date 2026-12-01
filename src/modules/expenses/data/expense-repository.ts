import "server-only";
import type { Expense as ExpenseRow } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  toCalendarDate,
  toUtcDate,
  type CalendarDate,
} from "@/shared/lib/date";
import {
  firstDayOfMonth,
  nextMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import type { Expense, NewExpense } from "../domain/expense";

/** BigInt column → number, refusing anything that wouldn't be exact. */
function toAmountMinor(value: bigint): number {
  const amountMinor = Number(value);
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(
      `Stored amount ${value} exceeds the safe integer range`,
    );
  }
  return amountMinor;
}

function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    name: row.name,
    // The Prisma enum and the domain ids are the same set; the compiler checks it here
    // and in `createExpense`, so adding a category to only one side fails the build.
    category: row.category,
    amountMinor: toAmountMinor(row.amountMinor),
    date: toCalendarDate(row.date),
    paidOn: row.paidOn ? toCalendarDate(row.paidOn) : null,
    note: row.note,
    recurringExpenseId: row.recurringExpenseId,
  };
}

/** The user's expenses dated in `month`, oldest first. */
export async function listExpensesForMonth(
  userId: string,
  month: MonthKey,
): Promise<Expense[]> {
  const rows = await db.expense.findMany({
    where: {
      userId,
      date: {
        gte: toUtcDate(firstDayOfMonth(month)),
        lt: toUtcDate(firstDayOfMonth(nextMonthKey(month))),
      },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return rows.map(toExpense);
}

export async function createExpense(
  userId: string,
  expense: NewExpense,
): Promise<Expense> {
  const row = await db.expense.create({
    data: {
      userId,
      name: expense.name,
      category: expense.category,
      amountMinor: BigInt(expense.amountMinor),
      date: toUtcDate(expense.date),
      paidOn: expense.paidOn ? toUtcDate(expense.paidOn) : null,
      note: expense.note,
    },
  });

  return toExpense(row);
}

/** Fields of an expense that can be changed after it was recorded. */
export type ExpenseChanges = Omit<NewExpense, "paidOn">;

/**
 * Updates one of the user's expenses. The new payment date is derived from the stored
 * one (kept if it was already paid), so the read and the write share a transaction.
 * Returns null when the expense doesn't exist or belongs to someone else.
 */
export async function updateExpense(
  userId: string,
  expenseId: string,
  changes: ExpenseChanges,
  resolvePaidOn: (previousPaidOn: CalendarDate | null) => CalendarDate | null,
): Promise<Expense | null> {
  return db.$transaction(async (transaction) => {
    const existing = await transaction.expense.findFirst({
      where: { id: expenseId, userId },
      select: { paidOn: true },
    });
    if (!existing) {
      return null;
    }

    const paidOn = resolvePaidOn(
      existing.paidOn ? toCalendarDate(existing.paidOn) : null,
    );
    const row = await transaction.expense.update({
      where: { id: expenseId },
      data: {
        name: changes.name,
        category: changes.category,
        amountMinor: BigInt(changes.amountMinor),
        date: toUtcDate(changes.date),
        paidOn: paidOn ? toUtcDate(paidOn) : null,
        note: changes.note,
      },
    });

    return toExpense(row);
  });
}

/** The user's expense, or null when it doesn't exist or belongs to someone else. */
export async function findExpense(
  userId: string,
  expenseId: string,
): Promise<Expense | null> {
  const row = await db.expense.findFirst({ where: { id: expenseId, userId } });
  return row ? toExpense(row) : null;
}

/**
 * Deletes one of the user's one-off expenses; false when there was nothing to delete.
 * A month's instance of a recurring bill is never deleted here: the bill would
 * simply generate it again, so bills are ended instead.
 */
export async function deleteOneOffExpense(
  userId: string,
  expenseId: string,
): Promise<boolean> {
  const { count } = await db.expense.deleteMany({
    where: { id: expenseId, userId, recurringExpenseId: null },
  });
  return count === 1;
}
