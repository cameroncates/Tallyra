import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { toCalendarDate } from "@/shared/lib/date";
import { monthKeyOf, nextMonthKey, type MonthKey } from "@/shared/lib/month";
import { toAmountMinor, toMonthColumn } from "./expense-mappers";

/** The last month the user completed, or null if they never have. */
export async function findLastCompletedMonth(
  userId: string,
): Promise<MonthKey | null> {
  const last = await db.monthCompletion.findFirst({
    where: { userId },
    orderBy: { month: "desc" },
    select: { month: true },
  });
  return last ? monthKeyOf(toCalendarDate(last.month)) : null;
}

export interface MonthCompletionRecord {
  month: MonthKey;
  completedAt: Date;
  /** Expenses this completion carried into the next month, leaving out deleted ones. */
  carriedCount: number;
  carriedAmountMinor: number;
  /** Carried expenses still unpaid: what reopening would move back. */
  returnableCount: number;
  /** One-off income it carried over, leaving out deleted entries. */
  carriedIncomeCount: number;
  /** Carried income still not received: what reopening would move back. */
  returnableIncomeCount: number;
}

export async function findMonthCompletion(
  userId: string,
  month: MonthKey,
): Promise<MonthCompletionRecord | null> {
  const completion = await db.monthCompletion.findUnique({
    where: { userId_month: { userId, month: toMonthColumn(month) } },
  });
  if (!completion) {
    return null;
  }

  const carried = { monthCompletionId: completion.id, deletionId: null };
  const [totals, returnableCount, carriedIncomeCount, returnableIncomeCount] =
    await Promise.all([
      db.expense.aggregate({
        where: carried,
        _count: true,
        _sum: { amountMinor: true },
      }),
      db.expense.count({ where: { ...carried, paidOn: null } }),
      db.income.count({ where: carried }),
      db.income.count({ where: { ...carried, receivedOn: null } }),
    ]);

  return {
    month,
    completedAt: completion.completedAt,
    carriedCount: totals._count,
    carriedAmountMinor: toAmountMinor(totals._sum.amountMinor ?? BigInt(0)),
    returnableCount,
    carriedIncomeCount,
    returnableIncomeCount,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

/**
 * Completes one of the user's months: its unpaid one-off expenses (see
 * `isCarriedOnCompletion`) and its one-off income still expected (see
 * `isIncomeCarriedOnCompletion`) count in the next month from now on. Their dates stay
 * as they were, so a bill due Dec 28 shows in January as overdue since Dec 28. Each is
 * linked to the completion, so reopening can move it back. Returns how many moved, or
 * null when the month was already completed.
 */
export async function completeMonthForUser(
  userId: string,
  month: MonthKey,
): Promise<{ carriedCount: number; carriedIncomeCount: number } | null> {
  try {
    return await db.$transaction(async (transaction) => {
      const completion = await transaction.monthCompletion.create({
        data: { userId, month: toMonthColumn(month) },
      });

      const countsInMonth = {
        userId,
        deletionId: null,
        month: completion.month,
      };
      const carriedOver = {
        month: toMonthColumn(nextMonthKey(month)),
        monthCompletionId: completion.id,
      };
      const carried = await transaction.expense.updateMany({
        where: { ...countsInMonth, paidOn: null, recurringExpenseId: null },
        data: carriedOver,
      });
      const carriedIncomes = await transaction.income.updateMany({
        where: { ...countsInMonth, receivedOn: null, recurringIncomeId: null },
        data: carriedOver,
      });

      return {
        carriedCount: carried.count,
        carriedIncomeCount: carriedIncomes.count,
      };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return null;
    }
    throw error;
  }
}

/**
 * Reopens a completed month: carried expenses that are still unpaid, and carried
 * income still not received, count in it again; ones settled since stay where they
 * were settled. Returns how many came back (leaving out deleted ones), or null when
 * the month isn't completed.
 */
export async function reopenMonthForUser(
  userId: string,
  month: MonthKey,
): Promise<{ returnedCount: number; returnedIncomeCount: number } | null> {
  return db.$transaction(async (transaction) => {
    const completion = await transaction.monthCompletion.findUnique({
      where: { userId_month: { userId, month: toMonthColumn(month) } },
    });
    if (!completion) {
      return null;
    }

    const returning = { monthCompletionId: completion.id };
    const backInMonth = { month: completion.month, monthCompletionId: null };
    const notDeleted = { deletionId: null };
    // Counted before moving them, leaving out deleted ones (they come back too, hidden).
    const [returnedCount, returnedIncomeCount] = await Promise.all([
      transaction.expense.count({
        where: { ...returning, ...notDeleted, paidOn: null },
      }),
      transaction.income.count({
        where: { ...returning, ...notDeleted, receivedOn: null },
      }),
    ]);
    await transaction.expense.updateMany({
      where: { ...returning, paidOn: null },
      data: backInMonth,
    });
    await transaction.income.updateMany({
      where: { ...returning, receivedOn: null },
      data: backInMonth,
    });

    // Settled carried entries keep counting where they were settled; removing the
    // completion only unlinks them.
    await transaction.monthCompletion.delete({ where: { id: completion.id } });
    return { returnedCount, returnedIncomeCount };
  });
}
