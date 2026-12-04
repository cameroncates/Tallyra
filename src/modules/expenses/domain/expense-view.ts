/** How the month's expenses are laid out: roomy rows with icons, or a checklist. */
export const EXPENSE_VIEWS = ["comfortable", "compact"] as const;
export type ExpenseView = (typeof EXPENSE_VIEWS)[number];
export const DEFAULT_EXPENSE_VIEW: ExpenseView = "comfortable";

/**
 * The cookie that remembers the chosen view on this device. A cookie (not browser
 * storage) so the server renders the right view from the first paint.
 */
export const EXPENSE_VIEW_COOKIE = "tallyra-expense-view";

/** About a year: a preference, kept until it's changed. */
export const EXPENSE_VIEW_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export function parseExpenseView(value: unknown): ExpenseView {
  return EXPENSE_VIEWS.find((view) => view === value) ?? DEFAULT_EXPENSE_VIEW;
}
