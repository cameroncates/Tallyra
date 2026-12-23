import "server-only";
import type {
  Income as IncomeRow,
  RecurringIncome as RecurringIncomeRow,
} from "@/generated/prisma/client";
import { toAmountMinor } from "@/modules/expenses/data/expense-mappers";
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
    carriedFrom: row.carriedFromDate
      ? toCalendarDate(row.carriedFromDate)
      : null,
  };
}

/** The columns of an income, ready to write. */
export function incomeColumns(income: NewIncome) {
  return {
    name: income.name,
    amountMinor: BigInt(income.amountMinor),
    date: toUtcDate(income.date),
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
