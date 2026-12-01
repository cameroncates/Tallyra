import { describe, expect, it } from "vitest";
import { ExpenseCategory } from "@/generated/prisma/enums";
import {
  EXPENSE_CATEGORY_IDS,
  expenseCategoryLabel,
  isExpenseCategoryId,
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
