import type { CalendarDate } from "@/shared/lib/date";
import type { ExpenseCategoryId } from "./categories";

/** A name used before, with what it was filed under and cost the last time. */
export interface ExpenseSuggestion {
  name: string;
  category: ExpenseCategoryId;
  amountMinor: number;
  lastUsedOn: CalendarDate;
}

/** Lower-cased, accents removed and spaces collapsed, so "Café " matches "cafe". */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * One suggestion per name (ignoring case and accents), from its most recent use,
 * most recently used first. Expects expenses newest first, as they're loaded.
 */
export function toExpenseSuggestions(
  expensesNewestFirst: readonly ExpenseSuggestion[],
  limit = 200,
): ExpenseSuggestion[] {
  const byName = new Map<string, ExpenseSuggestion>();
  for (const expense of expensesNewestFirst) {
    const key = normalizeName(expense.name);
    if (key !== "" && !byName.has(key)) {
      byName.set(key, expense);
    }
  }
  return [...byName.values()].slice(0, limit);
}

/**
 * Suggestions for what's been typed: names starting with it first, then names with a
 * word starting with it, each group most recently used first. Nothing for an empty box.
 */
export function matchExpenseSuggestions(
  suggestions: readonly ExpenseSuggestion[],
  typed: string,
  limit = 6,
): ExpenseSuggestion[] {
  const query = normalizeName(typed);
  if (query === "") {
    return [];
  }

  const startsWith: ExpenseSuggestion[] = [];
  const wordStartsWith: ExpenseSuggestion[] = [];
  for (const suggestion of suggestions) {
    const name = normalizeName(suggestion.name);
    if (name.startsWith(query)) {
      startsWith.push(suggestion);
    } else if (
      name.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(query))
    ) {
      wordStartsWith.push(suggestion);
    }
  }
  return [...startsWith, ...wordStartsWith].slice(0, limit);
}
