import "server-only";
import { randomUUID } from "node:crypto";
import {
  toAmountMinor,
  toMonthColumn,
} from "@/modules/expenses/data/expense-mappers";
import {
  dayOfMonthOf,
  dueDateInMonth,
  isActiveInMonth,
  type RecurringScope,
} from "@/modules/expenses/domain/recurring-expense";
import { db } from "@/server/db";
import {
  toCalendarDate,
  toUtcDate,
  type CalendarDate,
} from "@/shared/lib/date";
import {
  monthAfterDateChange,
  monthKeyOf,
  previousMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import {
  incomeForMonth,
  type Income,
  type NewIncome,
  type NewRecurringIncome,
} from "../domain/income";
import type { IncomeSuggestion } from "../domain/income-suggestions";
import { incomeColumns, toIncome, toRecurringIncome } from "./income-mappers";

/** An income's own fields, as an edit changes them; whether it came in is decided apart. */
export type IncomeChanges = Omit<NewIncome, "receivedOn">;

/** Decides when an edited income counts as received, from when it did before. */
type ReceivedOnResolver = (
  previousReceivedOn: CalendarDate | null,
) => CalendarDate | null;

/** An income of the user's that isn't deleted. */
const activeIncome = (userId: string, incomeId: string) => ({
  id: incomeId,
  userId,
  deletionId: null,
});

const toDateColumn = (date: CalendarDate | null) =>
  date ? toUtcDate(date) : null;

/**
 * The user's income that counts in one month, deleted entries left out. Income carried
 * over counts in the month it was carried into, though its date stays before it.
 */
export async function listIncomesForMonth(
  userId: string,
  month: MonthKey,
): Promise<Income[]> {
  const rows = await db.income.findMany({
    where: {
      userId,
      deletionId: null,
      month: toMonthColumn(month),
    },
    orderBy: [{ date: "asc" }, { name: "asc" }],
  });
  return rows.map(toIncome);
}

export async function findIncome(
  userId: string,
  incomeId: string,
): Promise<Income | null> {
  const row = await db.income.findFirst({
    where: activeIncome(userId, incomeId),
  });
  return row ? toIncome(row) : null;
}

export async function createIncome(
  userId: string,
  income: NewIncome,
): Promise<Income> {
  const row = await db.income.create({
    data: { userId, ...incomeColumns(income) },
  });
  return toIncome(row);
}

/**
 * Sets up a recurring income together with its first month, in one transaction, so
 * there's never one without the other.
 */
export async function createRecurringIncome(
  userId: string,
  source: NewRecurringIncome,
  firstMonthReceivedOn: CalendarDate | null,
): Promise<Income> {
  return db.$transaction(async (transaction) => {
    const sourceRow = await transaction.recurringIncome.create({
      data: {
        userId,
        name: source.name,
        amountMinor: BigInt(source.amountMinor),
        dayOfMonth: source.dayOfMonth,
        startsOn: toMonthColumn(source.startsIn),
        endsOn: source.endsIn ? toMonthColumn(source.endsIn) : null,
        note: source.note,
      },
    });
    const row = await transaction.income.create({
      data: {
        userId,
        ...incomeColumns({
          ...incomeForMonth(source, source.startsIn),
          receivedOn: firstMonthReceivedOn,
        }),
        recurringIncomeId: sourceRow.id,
        recurringPeriod: toMonthColumn(source.startsIn),
      },
    });
    return toIncome(row);
  });
}

/**
 * Makes sure every recurring income of the user that covers `month` has its entry in
 * it, in a single insert. Safe on every visit and from two tabs at once: the database
 * allows one entry per source per month, and existing ones (deleted ones included) are
 * skipped rather than duplicated or brought back.
 */
export async function ensureRecurringIncomesForMonth(
  userId: string,
  month: MonthKey,
): Promise<void> {
  const monthColumn = toMonthColumn(month);
  const rows = await db.recurringIncome.findMany({
    where: {
      userId,
      startsOn: { lte: monthColumn },
      OR: [{ endsOn: null }, { endsOn: { gte: monthColumn } }],
    },
  });
  const data = rows
    .map(toRecurringIncome)
    .filter((source) => isActiveInMonth(source, month))
    .map((source) => ({
      userId,
      ...incomeColumns(incomeForMonth(source, month)),
      recurringIncomeId: source.id,
      recurringPeriod: monthColumn,
    }));
  if (data.length > 0) {
    await db.income.createMany({ data, skipDuplicates: true });
  }
}

/** Changes one entry only; a month of a recurring income leaves the others as they are. */
export async function updateIncome(
  userId: string,
  incomeId: string,
  changes: IncomeChanges,
  resolveReceivedOn: ReceivedOnResolver,
): Promise<Income | null> {
  return db.$transaction(async (transaction) => {
    const existing = await transaction.income.findFirst({
      where: activeIncome(userId, incomeId),
    });
    if (!existing) {
      return null;
    }
    const receivedOn = resolveReceivedOn(
      existing.receivedOn ? toCalendarDate(existing.receivedOn) : null,
    );
    const row = await transaction.income.update({
      where: { id: incomeId },
      data: {
        ...incomeColumns({ ...changes, receivedOn }),
        month: toMonthColumn(
          monthAfterDateChange(toIncome(existing), changes.date),
        ),
      },
    });
    return toIncome(row);
  });
}

/**
 * Applies an edit of one month to that month, its recurring income, and the later
 * months that haven't come in yet. Received and earlier months are history and stay.
 * Returns null when the entry isn't a month of one of the user's recurring incomes.
 */
export async function updateRecurringIncomeFromMonth(
  userId: string,
  incomeId: string,
  changes: IncomeChanges,
  resolveReceivedOn: ReceivedOnResolver,
): Promise<Income | null> {
  return db.$transaction(async (transaction) => {
    const existing = await transaction.income.findFirst({
      where: {
        ...activeIncome(userId, incomeId),
        recurringIncomeId: { not: null },
      },
    });
    if (!existing?.recurringIncomeId || !existing.recurringPeriod) {
      return null;
    }
    const sourceId = existing.recurringIncomeId;
    const dayOfMonth = dayOfMonthOf(changes.date);
    const sharedFields = {
      name: changes.name,
      amountMinor: BigInt(changes.amountMinor),
      note: changes.note,
    };

    await transaction.recurringIncome.updateMany({
      where: { id: sourceId, userId },
      data: { ...sharedFields, dayOfMonth },
    });

    const receivedOn = resolveReceivedOn(
      existing.receivedOn ? toCalendarDate(existing.receivedOn) : null,
    );
    const updated = await transaction.income.update({
      where: { id: incomeId },
      data: {
        ...sharedFields,
        date: toUtcDate(changes.date),
        month: toMonthColumn(
          monthAfterDateChange(toIncome(existing), changes.date),
        ),
        receivedOn: toDateColumn(receivedOn),
      },
    });

    const laterMonths = await transaction.income.findMany({
      where: {
        userId,
        recurringIncomeId: sourceId,
        recurringPeriod: { gt: existing.recurringPeriod },
        receivedOn: null,
        deletionId: null,
      },
      select: { id: true, recurringPeriod: true },
    });
    for (const later of laterMonths) {
      if (!later.recurringPeriod) {
        continue;
      }
      const month = monthKeyOf(toCalendarDate(later.recurringPeriod));
      await transaction.income.update({
        where: { id: later.id },
        data: {
          ...sharedFields,
          date: toUtcDate(dueDateInMonth(dayOfMonth, month)),
        },
      });
    }

    return toIncome(updated);
  });
}

/** Marks an entry received on `today`; one that's already in keeps its date. */
export async function markIncomeReceived(
  userId: string,
  incomeId: string,
  today: CalendarDate,
): Promise<boolean> {
  const existing = await db.income.findFirst({
    where: activeIncome(userId, incomeId),
    select: { receivedOn: true },
  });
  if (!existing) {
    return false;
  }
  if (existing.receivedOn === null) {
    await db.income.updateMany({
      where: { ...activeIncome(userId, incomeId), receivedOn: null },
      data: { receivedOn: toUtcDate(today) },
    });
  }
  return true;
}

export async function markIncomeNotReceived(
  userId: string,
  incomeId: string,
): Promise<boolean> {
  const { count } = await db.income.updateMany({
    where: activeIncome(userId, incomeId),
    data: { receivedOn: null },
  });
  return count > 0;
}

/**
 * Deletes an entry and returns the id that undoes it, or null if there's nothing to
 * delete. For a month of a recurring income, "futureMonths" also deletes its later
 * months that haven't come in, and ends the recurring income before this month.
 */
export async function deleteIncome(
  userId: string,
  incomeId: string,
  scope: RecurringScope,
): Promise<string | null> {
  const deletionId = randomUUID();
  return db.$transaction(async (transaction) => {
    const existing = await transaction.income.findFirst({
      where: activeIncome(userId, incomeId),
    });
    if (!existing) {
      return null;
    }
    await transaction.income.update({
      where: { id: incomeId },
      data: { deletionId },
    });

    if (
      scope === "futureMonths" &&
      existing.recurringIncomeId &&
      existing.recurringPeriod
    ) {
      const month = monthKeyOf(toCalendarDate(existing.recurringPeriod));
      await transaction.income.updateMany({
        where: {
          userId,
          recurringIncomeId: existing.recurringIncomeId,
          recurringPeriod: { gt: existing.recurringPeriod },
          receivedOn: null,
          deletionId: null,
        },
        data: { deletionId },
      });
      const source = await transaction.recurringIncome.findFirstOrThrow({
        where: { id: existing.recurringIncomeId, userId },
        select: { endsOn: true },
      });
      await transaction.recurringIncome.update({
        where: { id: existing.recurringIncomeId },
        data: {
          // Ending before its first month means it covers no month at all.
          endsOn: toMonthColumn(previousMonthKey(month)),
          endedByDeletionId: deletionId,
          previousEndsOn: source.endsOn,
        },
      });
    }
    return deletionId;
  });
}

/** Undoes a delete: its entries come back, and a recurring income it ended runs on as before. */
export async function restoreIncomeDeletion(
  userId: string,
  deletionId: string,
): Promise<boolean> {
  return db.$transaction(async (transaction) => {
    const { count } = await transaction.income.updateMany({
      where: { userId, deletionId },
      data: { deletionId: null },
    });
    const ended = await transaction.recurringIncome.findMany({
      where: { userId, endedByDeletionId: deletionId },
      select: { id: true, previousEndsOn: true },
    });
    for (const source of ended) {
      await transaction.recurringIncome.update({
        where: { id: source.id },
        data: {
          endsOn: source.previousEndsOn,
          endedByDeletionId: null,
          previousEndsOn: null,
        },
      });
    }
    return count > 0 || ended.length > 0;
  });
}

/** Recent entries, newest first, for suggesting names already used. */
export async function listRecentIncomesForSuggestions(
  userId: string,
  limit = 50,
): Promise<IncomeSuggestion[]> {
  const rows = await db.income.findMany({
    where: { userId, deletionId: null },
    select: { name: true, amountMinor: true },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: limit,
  });
  return rows.map((row) => ({
    name: row.name,
    amountMinor: toAmountMinor(row.amountMinor),
  }));
}
