import type { CalendarDate } from "@/shared/lib/date";
import { sumMinorUnits } from "@/shared/lib/money";
import type { Expense } from "./expense";
import { normalizeName } from "./expense-suggestions";

type NamedExpense = Pick<Expense, "name" | "category">;

/** In a list, either one expense on its own or several entries for the same thing. */
export type ListEntry<Item> =
  | { kind: "single"; key: string; item: Item }
  /** Two or more, in the list's order. */
  | { kind: "group"; key: string; items: Item[] };

/**
 * Entries are "the same" when their names match, ignoring case, accents and spaces, and
 * they're filed under the same category: "Father" for family support and "Father" for
 * healthcare are different spending.
 */
export function sameExpenseKey(expense: NamedExpense): string {
  return `${expense.category}:${normalizeName(expense.name)}`;
}

/**
 * Folds entries for the same thing (e.g. three payments to Father) into one group, which
 * sits where its first entry was; everything else keeps its place. Purely for display:
 * each entry stays its own expense.
 */
export function groupSameExpenses<Item>(
  items: readonly Item[],
  expenseOf: (item: Item) => NamedExpense,
): ListEntry<Item>[] {
  const itemsByKey = new Map<string, Item[]>();
  for (const item of items) {
    const key = sameExpenseKey(expenseOf(item));
    const sameItems = itemsByKey.get(key);
    if (sameItems) {
      sameItems.push(item);
    } else {
      itemsByKey.set(key, [item]);
    }
  }
  // A Map iterates in insertion order, so each entry lands where its first item was.
  return [...itemsByKey].map(([key, sameItems]) =>
    sameItems.length === 1
      ? { kind: "single", key, item: sameItems[0]! }
      : { kind: "group", key, items: sameItems },
  );
}

export interface SameExpensesSummary {
  totalMinor: number;
  firstDate: CalendarDate;
  lastDate: CalendarDate;
}

/** What a group's row shows: the total and the dates it spans. Expects at least one expense. */
export function summarizeSameExpenses(
  expenses: readonly Pick<Expense, "amountMinor" | "date">[],
): SameExpensesSummary {
  const dates = expenses.map((expense) => expense.date).sort();
  return {
    totalMinor: sumMinorUnits(expenses.map((expense) => expense.amountMinor)),
    firstDate: dates[0]!,
    lastDate: dates[dates.length - 1]!,
  };
}
