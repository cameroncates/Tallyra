import { describe, expect, it } from "vitest";
import {
  calculatePercent,
  calculateSpendingChange,
  toCategoryBars,
} from "../domain/calculations";

describe("calculateSpendingChange", () => {
  it("reports spending less than last month", () => {
    expect(calculateSpendingChange(232964, 241210)).toEqual({
      direction: "less",
      percent: 3.4,
    });
  });

  it("reports spending more than last month", () => {
    expect(calculateSpendingChange(150, 100)).toEqual({
      direction: "more",
      percent: 50,
    });
  });

  it("reports no change", () => {
    expect(calculateSpendingChange(100, 100)).toEqual({
      direction: "same",
      percent: 0,
    });
  });

  it("has nothing to compare when there was no previous month", () => {
    expect(calculateSpendingChange(100, null)).toBeNull();
  });

  it("has nothing to compare when nothing was spent last month", () => {
    expect(calculateSpendingChange(100, 0)).toBeNull();
  });
});

describe("calculatePercent", () => {
  it("rounds to a whole percent", () => {
    expect(calculatePercent(1260000, 3000000)).toBe(42);
  });

  it("caps at 100 when the target is exceeded", () => {
    expect(calculatePercent(3500000, 3000000)).toBe(100);
  });

  it("never goes below 0", () => {
    expect(calculatePercent(-500, 1000)).toBe(0);
  });

  it("is 0 when there is no total", () => {
    expect(calculatePercent(10, 0)).toBe(0);
  });
});

describe("toCategoryBars", () => {
  it("sorts largest first and sizes bars against the largest", () => {
    const bars = toCategoryBars([
      { categoryName: "Groceries", amountMinor: 21235 },
      { categoryName: "Housing", amountMinor: 145000 },
      { categoryName: "Loans", amountMinor: 38500 },
    ]);

    expect(bars.map((bar) => [bar.categoryName, bar.widthPercent])).toEqual([
      ["Housing", 100],
      ["Loans", 27],
      ["Groceries", 15],
    ]);
  });

  it("does not change the input order", () => {
    const categories = [
      { categoryName: "Small", amountMinor: 1 },
      { categoryName: "Large", amountMinor: 2 },
    ];

    toCategoryBars(categories);

    expect(categories[0]?.categoryName).toBe("Small");
  });

  it("returns nothing for no categories", () => {
    expect(toCategoryBars([])).toEqual([]);
  });
});
