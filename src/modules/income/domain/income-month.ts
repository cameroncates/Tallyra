import { sumMinorUnits } from "@/shared/lib/money";
import type { Income } from "./income";

/** A month's income, as its card and the summary show it. */
export interface IncomeMonth {
  /** Soonest first; same-day entries by name. */
  incomes: Income[];
  /** Everything the month expects, received or not. */
  totalMinor: number;
  receivedMinor: number;
  /** Not received yet; always `totalMinor - receivedMinor`. */
  expectedMinor: number;
}

const isReceived = (income: Income) => income.receivedOn !== null;

const byDateThenName = (a: Income, b: Income) =>
  a.date.localeCompare(b.date) || a.name.localeCompare(b.name);

export function incomeMonth(incomes: readonly Income[]): IncomeMonth {
  const amounts = (list: readonly Income[]) =>
    sumMinorUnits(list.map((income) => income.amountMinor));
  return {
    incomes: [...incomes].sort(byDateThenName),
    totalMinor: amounts(incomes),
    receivedMinor: amounts(incomes.filter(isReceived)),
    expectedMinor: amounts(incomes.filter((income) => !isReceived(income))),
  };
}

export function hasIncome(month: IncomeMonth): boolean {
  return month.incomes.length > 0;
}

/** Split for the compact board: still expected under Still due, received under Paid. */
export function partitionIncome(month: IncomeMonth): {
  expected: Income[];
  received: Income[];
} {
  return {
    expected: month.incomes.filter((income) => !isReceived(income)),
    received: month.incomes.filter(isReceived),
  };
}

/**
 * Whether the month's income covers its bills: all its income less all its bills,
 * received and paid or not. Negative when the bills come to more.
 */
export function monthBalanceMinor(
  month: IncomeMonth,
  billsTotalMinor: number,
): number {
  return month.totalMinor - billsTotalMinor;
}
