import { monthKeyOf } from "@/shared/lib/month";
import type { Income, NewIncome } from "../domain/income";

export function buildNewIncome(overrides: Partial<NewIncome> = {}): NewIncome {
  return {
    name: "Salary",
    amountMinor: 90000000,
    date: "2026-12-01",
    receivedOn: "2026-12-01",
    note: null,
    ...overrides,
  };
}

let sequence = 0;

/** It counts in its date's month unless the test says otherwise (a carried-over one). */
export function buildIncome(overrides: Partial<Income> = {}): Income {
  sequence += 1;
  const income = {
    id: `income-${sequence}`,
    recurringIncomeId: null,
    ...buildNewIncome(),
    ...overrides,
  };
  return { ...income, month: overrides.month ?? monthKeyOf(income.date) };
}
