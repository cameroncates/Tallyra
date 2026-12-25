import { monthKeyOf } from "@/shared/lib/month";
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

/** It counts in its date's month unless the test says otherwise (a carried-over one). */
export function buildExpense(overrides: Partial<Expense> = {}): Expense {
  expenseSequence += 1;
  const expense = {
    id: `expense-${expenseSequence}`,
    recurringExpenseId: null,
    ...buildNewExpense(),
    ...overrides,
  };
  return { ...expense, month: overrides.month ?? monthKeyOf(expense.date) };
}
