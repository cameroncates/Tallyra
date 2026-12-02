/**
 * Marks the current month's column so the board can scroll to it. A plain module, not
 * the client board's: a server component importing a value from a "use client" file
 * gets a client reference instead of the value.
 */
export const CURRENT_MONTH_ATTRIBUTE = "data-current-month";
