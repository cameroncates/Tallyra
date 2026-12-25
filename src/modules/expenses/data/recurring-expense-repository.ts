import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  toCalendarDate,
  toUtcDate,
  type CalendarDate,
} from "@/shared/lib/date";
import {
  monthAfterDateChange,
  monthKeyOf,
  type MonthKey,
} from "@/shared/lib/month";
import type { Expense } from "../domain/expense";
import {
  dayOfMonthOf,
  dueDateInMonth,
  instanceForMonth,
  isActiveInMonth,
  type NewRecurringExpense,
  type RecurringExpense,
} from "../domain/recurring-expense";
import type { ExpenseChanges } from "./expense-repository";
import {
  expenseColumns,
  toExpense,
  toMonthColumn,
  toRecurringExpense,
} from "./expense-mappers";

/**
 * Sets up a monthly bill together with its first month, in one transaction, so there's
 * never a bill without its first expense or the other way round.
 */
export async function createRecurringExpense(
  userId: string,
  bill: NewRecurringExpense,
  firstMonthPaidOn: CalendarDate | null,
): Promise<Expense> {
  return db.$transaction(async (transaction) => {
    const billRow = await transaction.recurringExpense.create({
      data: {
        userId,
        name: bill.name,
        category: bill.category,
        amountMinor: BigInt(bill.amountMinor),
        dayOfMonth: bill.dayOfMonth,
        startsOn: toMonthColumn(bill.startsIn),
        endsOn: bill.endsIn ? toMonthColumn(bill.endsIn) : null,
        note: bill.note,
      },
    });

    const expenseRow = await transaction.expense.create({
      data: {
        userId,
        ...expenseColumns({
          ...instanceForMonth(bill, bill.startsIn),
          paidOn: firstMonthPaidOn,
        }),
        recurringExpenseId: billRow.id,
        recurringPeriod: toMonthColumn(bill.startsIn),
      },
    });

    return toExpense(expenseRow);
  });
}

/**
 * Makes sure every bill of the user that covers one of `months` has its expense in
 * that month, in a single insert. Safe to call on every visit and from two tabs at
 * once: the database allows one expense per bill per month, and existing ones
 * (deleted ones included) are skipped rather than duplicated or brought back.
 */
export async function ensureRecurringExpensesForMonths(
  userId: string,
  months: readonly MonthKey[],
): Promise<void> {
  if (months.length === 0) {
    return;
  }
  const sorted = [...months].sort();
  const rows = await db.recurringExpense.findMany({
    where: {
      userId,
      deletionId: null,
      startsOn: { lte: toMonthColumn(sorted[sorted.length - 1]!) },
      OR: [{ endsOn: null }, { endsOn: { gte: toMonthColumn(sorted[0]!) } }],
    },
  });

  const data = rows.flatMap((row) => {
    const bill = toRecurringExpense(row);
    return months
      .filter((month) => isActiveInMonth(bill, month))
      .map((month) => ({
        userId,
        ...expenseColumns(instanceForMonth(bill, month)),
        recurringExpenseId: bill.id,
        recurringPeriod: toMonthColumn(month),
      }));
  });
  if (data.length > 0) {
    await db.expense.createMany({ data, skipDuplicates: true });
  }
}

export async function ensureRecurringExpensesForMonth(
  userId: string,
  month: MonthKey,
): Promise<void> {
  await ensureRecurringExpensesForMonths(userId, [month]);
}

/** The user's bills that haven't been deleted, ended ones included. */
export async function listRecurringExpenses(
  userId: string,
): Promise<RecurringExpense[]> {
  const rows = await db.recurringExpense.findMany({
    where: { userId, deletionId: null },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toRecurringExpense);
}

/**
 * Which bill months already exist between `from` and `to` (inclusive), deleted ones
 * too, as "billId:YYYY-MM" keys. Planning skips these, so a deleted month isn't
 * shown as coming up.
 */
export async function listExistingBillMonths(
  userId: string,
  from: MonthKey,
  to: MonthKey,
): Promise<Set<string>> {
  const rows = await db.expense.findMany({
    where: {
      userId,
      recurringExpenseId: { not: null },
      recurringPeriod: { gte: toMonthColumn(from), lte: toMonthColumn(to) },
    },
    select: { recurringExpenseId: true, recurringPeriod: true },
  });
  return new Set(
    rows.flatMap((row) =>
      row.recurringExpenseId && row.recurringPeriod
        ? [
            billMonthKey(
              row.recurringExpenseId,
              monthKeyOf(toCalendarDate(row.recurringPeriod)),
            ),
          ]
        : [],
    ),
  );
}

export function billMonthKey(billId: string, month: MonthKey): string {
  return `${billId}:${month}`;
}

/** One month of a bill the user owns, with its bill and the month it belongs to. */
async function findBillMonth(
  transaction: Prisma.TransactionClient,
  userId: string,
  expenseId: string,
) {
  const row = await transaction.expense.findFirst({
    where: {
      id: expenseId,
      userId,
      deletionId: null,
      recurringExpenseId: { not: null },
    },
  });
  if (!row?.recurringExpenseId || !row.recurringPeriod) {
    return null;
  }
  return {
    row,
    billId: row.recurringExpenseId,
    period: row.recurringPeriod,
  };
}

/**
 * Applies an edit of one month to that month, the bill, and the bill's later months
 * that aren't paid yet. Paid and earlier months are history and stay as they were.
 * Returns null when the expense isn't one of the user's bill months.
 */
export async function updateRecurringExpenseFromMonth(
  userId: string,
  expenseId: string,
  changes: ExpenseChanges,
  resolvePaidOn: (previousPaidOn: CalendarDate | null) => CalendarDate | null,
): Promise<Expense | null> {
  return db.$transaction(async (transaction) => {
    const billMonth = await findBillMonth(transaction, userId, expenseId);
    if (!billMonth) {
      return null;
    }

    const dayOfMonth = dayOfMonthOf(changes.date);
    const sharedFields = {
      name: changes.name,
      category: changes.category,
      amountMinor: BigInt(changes.amountMinor),
      note: changes.note,
    };

    await transaction.recurringExpense.updateMany({
      where: { id: billMonth.billId, userId },
      data: { ...sharedFields, dayOfMonth },
    });

    const previousPaidOn = billMonth.row.paidOn
      ? toCalendarDate(billMonth.row.paidOn)
      : null;
    const paidOn = resolvePaidOn(previousPaidOn);
    const updated = await transaction.expense.update({
      where: { id: expenseId },
      data: {
        ...sharedFields,
        date: toUtcDate(changes.date),
        month: toMonthColumn(
          monthAfterDateChange(toExpense(billMonth.row), changes.date),
        ),
        paidOn: paidOn ? toUtcDate(paidOn) : null,
      },
    });

    const laterMonths = await transaction.expense.findMany({
      where: {
        userId,
        recurringExpenseId: billMonth.billId,
        recurringPeriod: { gt: billMonth.period },
        paidOn: null,
        deletionId: null,
      },
      select: { id: true, recurringPeriod: true },
    });
    for (const later of laterMonths) {
      if (!later.recurringPeriod) {
        continue;
      }
      const month = monthKeyOf(toCalendarDate(later.recurringPeriod));
      await transaction.expense.update({
        where: { id: later.id },
        data: {
          ...sharedFields,
          date: toUtcDate(dueDateInMonth(dayOfMonth, month)),
        },
      });
    }

    return toExpense(updated);
  });
}
