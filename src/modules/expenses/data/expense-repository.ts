import "server-only";
import { db } from "@/server/db";
import {
  toCalendarDate,
  toUtcDate,
  type CalendarDate,
} from "@/shared/lib/date";
import { monthAfterDateChange, type MonthKey } from "@/shared/lib/month";
import type { Expense, NewExpense } from "../domain/expense";
import type { ExpenseSuggestion } from "../domain/expense-suggestions";
import {
  expenseColumns,
  toAmountMinor,
  toExpense,
  toMonthColumn,
} from "./expense-mappers";

/**
 * The user's expenses that count in the months from `from` to `to`, oldest first,
 * leaving out deleted ones. A carried-over expense counts in the month it was carried
 * into, though its date stays in the month before.
 */
export async function listExpensesBetweenMonths(
  userId: string,
  from: MonthKey,
  to: MonthKey,
): Promise<Expense[]> {
  const rows = await db.expense.findMany({
    where: {
      userId,
      deletionId: null,
      month: { gte: toMonthColumn(from), lte: toMonthColumn(to) },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return rows.map(toExpense);
}

/** The user's expenses that count in `month`, oldest first, leaving out deleted ones. */
export async function listExpensesForMonth(
  userId: string,
  month: MonthKey,
): Promise<Expense[]> {
  return listExpensesBetweenMonths(userId, month, month);
}

export async function createExpense(
  userId: string,
  expense: NewExpense,
): Promise<Expense> {
  const row = await db.expense.create({
    data: { userId, ...expenseColumns(expense) },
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
      where: { id: expenseId, userId, deletionId: null },
    });
    if (!existing) {
      return null;
    }
    const month = monthAfterDateChange(toExpense(existing), changes.date);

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
        month: toMonthColumn(month),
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
  const row = await db.expense.findFirst({
    where: { id: expenseId, userId, deletionId: null },
  });
  return row ? toExpense(row) : null;
}

/**
 * Marks one of the user's unpaid expenses as paid. An expense that is already paid
 * keeps its payment date, so a double click can't change it. Returns null when there
 * is no such expense of theirs.
 */
export async function markExpensePaid(
  userId: string,
  expenseId: string,
  resolvePaidOn: (date: CalendarDate) => CalendarDate,
): Promise<Expense | null> {
  return db.$transaction(async (transaction) => {
    const existing = await transaction.expense.findFirst({
      where: { id: expenseId, userId, deletionId: null },
    });
    if (!existing) {
      return null;
    }
    if (existing.paidOn) {
      return toExpense(existing);
    }

    const row = await transaction.expense.update({
      where: { id: expenseId },
      data: {
        paidOn: toUtcDate(resolvePaidOn(toCalendarDate(existing.date))),
      },
    });
    return toExpense(row);
  });
}

/** How far back name suggestions look: plenty for every name in regular use. */
const SUGGESTION_SOURCE_SIZE = 500;

/**
 * The user's most recent expenses (not deleted), newest first, as raw material for
 * name suggestions. Only the fields a suggestion needs are read.
 */
export async function listRecentExpensesForSuggestions(
  userId: string,
): Promise<ExpenseSuggestion[]> {
  const rows = await db.expense.findMany({
    where: { userId, deletionId: null },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: SUGGESTION_SOURCE_SIZE,
    select: { name: true, category: true, amountMinor: true, date: true },
  });

  return rows.map((row) => ({
    name: row.name,
    category: row.category,
    amountMinor: toAmountMinor(row.amountMinor),
    lastUsedOn: toCalendarDate(row.date),
  }));
}

/**
 * Marks one of the user's paid expenses as unpaid again. Returns null when there is no
 * such live expense of theirs.
 */
export async function markExpenseUnpaid(
  userId: string,
  expenseId: string,
): Promise<Expense | null> {
  const { count } = await db.expense.updateMany({
    where: { id: expenseId, userId, deletionId: null },
    data: { paidOn: null },
  });
  if (count === 0) {
    return null;
  }
  return findExpense(userId, expenseId);
}
