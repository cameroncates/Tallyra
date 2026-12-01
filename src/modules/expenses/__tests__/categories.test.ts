import { describe, expect, it } from "vitest";
import { ExpenseCategory } from "@/generated/prisma/enums";
import {
  EXPENSE_CATEGORY_IDS,
  expenseCategoryLabel,
  isExpenseCategoryId,
  categoryTiles,
  lastTileAfterPicking,
  PRIMARY_EXPENSE_CATEGORY_IDS,
  searchExpenseCategories,
} from "../domain/categories";

describe("expense categories", () => {
  it("match the database enum exactly", () => {
    expect([...EXPENSE_CATEGORY_IDS].sort()).toEqual(
      Object.values(ExpenseCategory).sort(),
    );
  });

  it("each have a distinct label", () => {
    const labels = EXPENSE_CATEGORY_IDS.map(expenseCategoryLabel);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("recognizes valid ids only", () => {
    expect(isExpenseCategoryId("groceries")).toBe(true);
    expect(isExpenseCategoryId("Groceries")).toBe(false);
    expect(isExpenseCategoryId("toString")).toBe(false);
    expect(isExpenseCategoryId(undefined)).toBe(false);
  });
});

describe("category tiles", () => {
  it("show the common categories, ending with the swappable last tile", () => {
    expect(categoryTiles("subscriptions")).toEqual([
      ...PRIMARY_EXPENSE_CATEGORY_IDS,
    ]);
    expect(categoryTiles("pets").at(-1)).toBe("pets");
    expect(categoryTiles("pets")).toHaveLength(
      PRIMARY_EXPENSE_CATEGORY_IDS.length,
    );
  });

  it("put a category picked from the full list on the last tile", () => {
    expect(lastTileAfterPicking("fitness")).toBe("fitness");
    expect(lastTileAfterPicking("travel", "fitness")).toBe("travel");
  });

  it("bring back a hidden common category the same way", () => {
    expect(lastTileAfterPicking("subscriptions", "pets")).toBe("subscriptions");
  });

  it("leave the last tile alone for Other, a visible tile, or nothing", () => {
    expect(lastTileAfterPicking("other", "pets")).toBe("pets");
    expect(lastTileAfterPicking("groceries", "pets")).toBe("pets");
    expect(lastTileAfterPicking(undefined)).toBe("subscriptions");
  });

  it("are all real categories, and never Other", () => {
    for (const id of PRIMARY_EXPENSE_CATEGORY_IDS) {
      expect(isExpenseCategoryId(id)).toBe(true);
    }
    expect(PRIMARY_EXPENSE_CATEGORY_IDS).not.toContain("other");
  });
});

describe("searchExpenseCategories", () => {
  it("lists every category for an empty search", () => {
    expect(searchExpenseCategories("  ")).toEqual([...EXPENSE_CATEGORY_IDS]);
  });

  it.each([
    ["gym", ["fitness"]],
    ["GYM", ["fitness"]],
    ["family", ["family"]],
    ["netflix", ["subscriptions"]],
    ["rent", ["housing"]],
    ["café", ["dining"]],
    ["vet", ["pets"]],
  ])("finds %j", (query, expected) => {
    expect(searchExpenseCategories(query)).toEqual(expected);
  });

  it("matches the start of words, in display order", () => {
    // "card" (loans), "car" (insurance, transport) and "care" (personal care).
    expect(searchExpenseCategories("car")).toEqual([
      "loans",
      "insurance",
      "transport",
      "personal_care",
    ]);
  });

  it("requires every word typed to match", () => {
    expect(searchExpenseCategories("bank charges")).toEqual(["taxes"]);
    expect(searchExpenseCategories("gym netflix")).toEqual([]);
  });

  it("finds nothing for an unknown word", () => {
    expect(searchExpenseCategories("zzz")).toEqual([]);
  });
});
