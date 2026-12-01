/**
 * The fixed set of expense categories, in display order. The ids are stored in the
 * database (the `expense_category` enum), so an id must never be renamed or removed;
 * labels can change freely. Icons and colors live in the UI layer.
 */
export const EXPENSE_CATEGORY_IDS = [
  "housing",
  "utilities",
  "internet",
  "loans",
  "insurance",
  "groceries",
  "dining",
  "transport",
  "health",
  "home",
  "subscriptions",
  "other",
] as const;

export type ExpenseCategoryId = (typeof EXPENSE_CATEGORY_IDS)[number];

const EXPENSE_CATEGORY_LABELS: Readonly<Record<ExpenseCategoryId, string>> = {
  housing: "Rent & housing",
  utilities: "Utilities",
  internet: "Internet & phone",
  loans: "Loans",
  insurance: "Insurance",
  groceries: "Groceries",
  dining: "Dining out",
  transport: "Transport",
  health: "Health",
  home: "Home",
  subscriptions: "Subscriptions",
  other: "Other",
};

export function isExpenseCategoryId(
  value: unknown,
): value is ExpenseCategoryId {
  return (
    typeof value === "string" &&
    (EXPENSE_CATEGORY_IDS as readonly string[]).includes(value)
  );
}

export function expenseCategoryLabel(id: ExpenseCategoryId): string {
  return EXPENSE_CATEGORY_LABELS[id];
}
