import "server-only";
import type { Expense as ExpenseRow } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { toCalendarDate, toUtcDate } from "@/shared/lib/date";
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
