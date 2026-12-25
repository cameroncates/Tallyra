import "server-only";
import type {
  Income as IncomeRow,
  RecurringIncome as RecurringIncomeRow,
} from "@/generated/prisma/client";
import {
  toAmountMinor,
  toMonthColumn,
} from "@/modules/expenses/data/expense-mappers";
import { toCalendarDate, toUtcDate } from "@/shared/lib/date";
import { monthKeyOf } from "@/shared/lib/month";
import type { Income, NewIncome, RecurringIncome } from "../domain/income";

export function toIncome(row: IncomeRow): Income {
  return {
    id: row.id,
    name: row.name,
    amountMinor: toAmountMinor(row.amountMinor),
    date: toCalendarDate(row.date),
    receivedOn: row.receivedOn ? toCalendarDate(row.receivedOn) : null,
    note: row.note,
    recurringIncomeId: row.recurringIncomeId,
    month: monthKeyOf(toCalendarDate(row.month)),
  };
}

/** The columns of a new income, ready to write. It counts in its date's month. */
export function incomeColumns(income: NewIncome) {
  return {
    name: income.name,
    amountMinor: BigInt(income.amountMinor),
    date: toUtcDate(income.date),
    month: toMonthColumn(monthKeyOf(income.date)),
    receivedOn: income.receivedOn ? toUtcDate(income.receivedOn) : null,
    note: income.note,
  };
}

export function toRecurringIncome(row: RecurringIncomeRow): RecurringIncome {
  return {
    id: row.id,
    name: row.name,
    amountMinor: toAmountMinor(row.amountMinor),
    dayOfMonth: row.dayOfMonth,
    startsIn: monthKeyOf(toCalendarDate(row.startsOn)),
    endsIn: row.endsOn ? monthKeyOf(toCalendarDate(row.endsOn)) : null,
    note: row.note,
  };
}
