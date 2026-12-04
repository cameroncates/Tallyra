import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  createExpense,
  listExpensesForMonth,
} from "../data/expense-repository";
import { EXPENSE_CATEGORY_IDS } from "../domain/categories";
import { buildNewExpense } from "./factories";

describe("expense repository", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("stores an expense and reads it back exactly", async () => {
    const user = await createTestUser();
    const input = buildNewExpense({
      name: "Electricity",
      category: "utilities",
      amountMinor: 9640,
      date: "2026-12-12",
      paidOn: null,
      note: "Winter rate",
    });

    const created = await createExpense(user.id, input);

    expect(created).toEqual({
      ...input,
      id: expect.any(String),
      recurringExpenseId: null,
      carriedFrom: null,
    });
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([created]);
  });

  it("lists only the requested month, oldest first, including both edges", async () => {
    const user = await createTestUser();
    await createExpense(
      user.id,
      buildNewExpense({ name: "Nov 30", date: "2026-11-30" }),
    );
    const lastDay = await createExpense(
      user.id,
      buildNewExpense({ name: "Dec 31", date: "2026-12-31" }),
    );
    const firstDay = await createExpense(
      user.id,
      buildNewExpense({ name: "Dec 1", date: "2026-12-01" }),
    );
    await createExpense(
      user.id,
      buildNewExpense({ name: "Jan 1", date: "2027-01-01" }),
    );

    const december = await listExpensesForMonth(user.id, "2026-12");

    expect(december.map((expense) => expense.name)).toEqual([
      firstDay.name,
      lastDay.name,
    ]);
  });

  it("never returns another person's expenses", async () => {
    const owner = await createTestUser();
    const someoneElse = await createTestUser();
    await createExpense(someoneElse.id, buildNewExpense());

    expect(await listExpensesForMonth(owner.id, "2026-12")).toEqual([]);
  });

  it("keeps amounts beyond 32-bit integers exact", async () => {
    const user = await createTestUser({ currency: "IDR" });
    // 50,000,000,000.00 IDR: far beyond 2^31 minor units, still a safe integer.
    const amountMinor = 5_000_000_000_000;

    const created = await createExpense(
      user.id,
      buildNewExpense({ amountMinor }),
    );

    expect(created.amountMinor).toBe(amountMinor);
  });

  it("stores every category the app offers", async () => {
    const user = await createTestUser();

    for (const category of EXPENSE_CATEGORY_IDS) {
      const expense = await createExpense(
        user.id,
        buildNewExpense({ name: category, category }),
      );
      expect(expense.category).toBe(category);
    }
  });

  describe("database constraints", () => {
    it("rejects a zero or negative amount even if validation is bypassed", async () => {
      const user = await createTestUser();

      await expect(
        createExpense(user.id, buildNewExpense({ amountMinor: 0 })),
      ).rejects.toThrow();
      await expect(
        createExpense(user.id, buildNewExpense({ amountMinor: -500 })),
      ).rejects.toThrow();
    });

    it("rejects a currency that isn't an ISO 4217 code", async () => {
      await expect(createTestUser({ currency: "usd" })).rejects.toThrow();
    });

    it("removes a person's expenses when their account is deleted", async () => {
      const user = await createTestUser();
      await createExpense(user.id, buildNewExpense());

      await db.user.delete({ where: { id: user.id } });

      expect(await db.expense.count()).toBe(0);
    });
  });
});
