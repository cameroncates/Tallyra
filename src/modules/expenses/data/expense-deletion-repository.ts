import "server-only";
import { db } from "@/server/db";
import { toCalendarDate } from "@/shared/lib/date";
import { monthKeyOf, previousMonthKey } from "@/shared/lib/month";
import type { RecurringScope } from "../domain/recurring-expense";
import { toMonthColumn } from "./expense-mappers";

/**
 * The bill's new end when it's deleted from `period` on: the month before, unless it
 * already ended earlier. Ending a bill never extends it.
 */
function earlierEnd(currentEnd: Date | null, period: Date): Date {
  const monthBefore = toMonthColumn(
    previousMonthKey(monthKeyOf(toCalendarDate(period))),
  );
  return currentEnd && currentEnd < monthBefore ? currentEnd : monthBefore;
}

/**
 * Moves one of the user's expenses to Recently deleted, as one deletion that undo can
 * restore. For a month of a bill, "futureMonths" also deletes the bill's later unpaid
 * months and ends the bill (removing it entirely if this was its first month); paid
 * months stay, since they're a record of money already spent. Returns the deletion's
 * id, or null when there's no such live expense of theirs.
 */
export async function deleteExpense(
  userId: string,
  expenseId: string,
  scope: RecurringScope,
): Promise<string | null> {
  return db.$transaction(async (transaction) => {
    const expense = await transaction.expense.findFirst({
      where: { id: expenseId, userId, deletionId: null },
      include: { recurringExpense: true },
    });
    if (!expense) {
      return null;
    }

    const bill = expense.recurringExpense;
    const period = expense.recurringPeriod;
    const endsBill =
      scope === "futureMonths" && bill !== null && period !== null;
    const isBillsFirstMonth =
      endsBill && bill.startsOn.getTime() === period.getTime();

    const deletion = await transaction.expenseDeletion.create({
      data: {
        userId,
        // Ending (not removing) a bill changes its end; remember it for undo.
        ...(endsBill && !isBillsFirstMonth
          ? { endedRecurringExpenseId: bill.id, previousEndsOn: bill.endsOn }
          : {}),
      },
    });

    await transaction.expense.update({
      where: { id: expense.id },
      data: { deletionId: deletion.id },
    });

    if (endsBill) {
      await transaction.expense.updateMany({
        where: {
          userId,
          recurringExpenseId: bill.id,
          recurringPeriod: { gt: period },
          paidOn: null,
          deletionId: null,
        },
        data: { deletionId: deletion.id },
      });

      await transaction.recurringExpense.update({
        where: { id: bill.id },
        data: isBillsFirstMonth
          ? { deletionId: deletion.id }
          : { endsOn: earlierEnd(bill.endsOn, period) },
      });
    }

    return deletion.id;
  });
}

/**
 * Undoes a deletion: everything it removed comes back, and a bill it ended gets its
 * previous end again. Returns false when there's no such deletion of the user's.
 */
export async function restoreDeletion(
  userId: string,
  deletionId: string,
): Promise<boolean> {
  return db.$transaction(async (transaction) => {
    const deletion = await transaction.expenseDeletion.findFirst({
      where: { id: deletionId, userId },
    });
    if (!deletion) {
      return false;
    }

    await transaction.expense.updateMany({
      where: { userId, deletionId },
      data: { deletionId: null },
    });
    await transaction.recurringExpense.updateMany({
      where: { userId, deletionId },
      data: { deletionId: null },
    });
    if (deletion.endedRecurringExpenseId) {
      await transaction.recurringExpense.updateMany({
        where: { id: deletion.endedRecurringExpenseId, userId },
        data: { endsOn: deletion.previousEndsOn },
      });
    }

    // Everything is detached first, so removing the deletion removes nothing else.
    await transaction.expenseDeletion.delete({ where: { id: deletionId } });
    return true;
  });
}
