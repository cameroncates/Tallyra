import type { Expense, NewExpense } from "../domain/expense";

export function buildNewExpense(
  overrides: Partial<NewExpense> = {},
): NewExpense {
  return {
    name: "Groceries",
    category: "groceries",
    amountMinor: 21235,
    date: "2026-12-01",
    paidOn: "2026-12-01",
    note: null,
    ...overrides,
  };
}

let expenseSequence = 0;

export function buildExpense(overrides: Partial<Expense> = {}): Expense {
  expenseSequence += 1;
  return {
    id: `expense-${expenseSequence}`,
    recurringExpenseId: null,
    carriedFrom: null,
    ...buildNewExpense(),
    ...overrides,
  };
}
