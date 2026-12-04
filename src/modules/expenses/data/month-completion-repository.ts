import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { toCalendarDate, toUtcDate } from "@/shared/lib/date";
import {
  firstDayOfMonth,
  monthKeyOf,
  nextMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import { carriedOverDate } from "../domain/month-completion";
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
  const [totals, returnableCount] = await Promise.all([
    db.expense.aggregate({
      where: carried,
      _count: true,
      _sum: { amountMinor: true },
    }),
    db.expense.count({ where: { ...carried, paidOn: null } }),
  ]);

  return {
    month,
    completedAt: completion.completedAt,
    carriedCount: totals._count,
    carriedAmountMinor: toAmountMinor(totals._sum.amountMinor ?? BigInt(0)),
    returnableCount,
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
 * `isCarriedOnCompletion`) move to the same day of the next month, each remembering
 * its date so reopening can move it back. Returns how many moved, or null when the
 * month was already completed.
 */
export async function completeMonthForUser(
  userId: string,
  month: MonthKey,
): Promise<{ carriedCount: number } | null> {
  try {
    return await db.$transaction(async (transaction) => {
      const completion = await transaction.monthCompletion.create({
        data: { userId, month: toMonthColumn(month) },
      });

      const carried = await transaction.expense.findMany({
        where: {
          userId,
          deletionId: null,
          paidOn: null,
          recurringExpenseId: null,
          date: {
            gte: toUtcDate(firstDayOfMonth(month)),
            lt: toUtcDate(firstDayOfMonth(nextMonthKey(month))),
          },
        },
        select: { id: true, date: true },
      });

      for (const expense of carried) {
        await transaction.expense.update({
          where: { id: expense.id },
          data: {
            date: toUtcDate(carriedOverDate(toCalendarDate(expense.date))),
            carriedFromDate: expense.date,
            monthCompletionId: completion.id,
          },
        });
      }

      return { carriedCount: carried.length };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return null;
    }
    throw error;
  }
}

/**
 * Reopens a completed month: carried expenses that are still unpaid go back to their
 * dates in it; ones paid since stay where they were paid. Returns how many came back
 * (leaving out deleted ones), or null when the month isn't completed.
 */
export async function reopenMonthForUser(
  userId: string,
  month: MonthKey,
): Promise<{ returnedCount: number } | null> {
  return db.$transaction(async (transaction) => {
    const completion = await transaction.monthCompletion.findUnique({
      where: { userId_month: { userId, month: toMonthColumn(month) } },
    });
    if (!completion) {
      return null;
    }

    const returning = await transaction.expense.findMany({
      where: { monthCompletionId: completion.id, paidOn: null },
      select: { id: true, carriedFromDate: true, deletionId: true },
    });
    for (const expense of returning) {
      await transaction.expense.update({
        where: { id: expense.id },
        data: {
          // Always set while linked to a completion; the database checks it.
          ...(expense.carriedFromDate ? { date: expense.carriedFromDate } : {}),
          carriedFromDate: null,
          monthCompletionId: null,
        },
      });
    }

    // Paid carried expenses keep their date and where they came from; removing the
    // completion only unlinks them.
    await transaction.monthCompletion.delete({ where: { id: completion.id } });
    return {
      returnedCount: returning.filter((expense) => expense.deletionId === null)
        .length,
    };
  });
}
