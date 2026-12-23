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

export function buildIncome(overrides: Partial<Income> = {}): Income {
  sequence += 1;
  return {
    id: `income-${sequence}`,
    recurringIncomeId: null,
    carriedFrom: null,
    ...buildNewIncome(),
    ...overrides,
  };
}
