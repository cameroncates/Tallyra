import type { CategorySpend } from "./dashboard-summary";

export interface SpendingChange {
  direction: "less" | "more" | "same";
  /** Absolute change, rounded to one decimal place. */
  percent: number;
}

/** Month-over-month change, or `null` when there is nothing meaningful to compare with. */
export function calculateSpendingChange(
  currentMinor: number,
  previousMinor: number | null,
): SpendingChange | null {
  if (previousMinor === null || previousMinor <= 0) {
    return null;
  }

  const percent =
    Math.round(
      (Math.abs(currentMinor - previousMinor) / previousMinor) * 1000,
    ) / 10;
  if (percent === 0) {
    return { direction: "same", percent: 0 };
  }

  return { direction: currentMinor < previousMinor ? "less" : "more", percent };
}

/** Whole-number share of `part` in `total`, clamped to 0–100. */
export function calculatePercent(part: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((part / total) * 100)));
}

export interface CategoryBar extends CategorySpend {
  /** Bar length relative to the largest category (which is 100). */
  widthPercent: number;
}

/** Categories from largest to smallest, sized against the largest one. */
export function toCategoryBars(
  categories: readonly CategorySpend[],
): CategoryBar[] {
  const sorted = [...categories].sort((a, b) => b.amountMinor - a.amountMinor);
  const largest = sorted[0]?.amountMinor ?? 0;

  return sorted.map((category) => ({
    ...category,
    widthPercent: calculatePercent(category.amountMinor, largest),
  }));
}
