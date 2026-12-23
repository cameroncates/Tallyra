import { normalizeName } from "@/modules/expenses/domain/expense-suggestions";

/** A source of income used before, with its amount the last time. */
export interface IncomeSuggestion {
  name: string;
  amountMinor: number;
}

/**
 * One suggestion per name (ignoring case and accents), from its most recent entry,
 * most recent first. Expects entries newest first, as they're loaded.
 */
export function toIncomeSuggestions(
  incomesNewestFirst: readonly IncomeSuggestion[],
  limit = 4,
): IncomeSuggestion[] {
  const byName = new Map<string, IncomeSuggestion>();
  for (const income of incomesNewestFirst) {
    const key = normalizeName(income.name);
    if (key !== "" && !byName.has(key)) {
      byName.set(key, { name: income.name, amountMinor: income.amountMinor });
    }
  }
  return [...byName.values()].slice(0, limit);
}
