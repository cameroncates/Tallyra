import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  findExpense,
  listExpensesForMonth,
  markExpensePaid,
} from "../data/expense-repository";
import {
  createRecurringExpense,
  ensureRecurringExpensesForMonth,
  updateRecurringExpenseFromMonth,
} from "../data/recurring-expense-repository";
import type { NewRecurringExpense } from "../domain/recurring-expense";

function buildBill(
  overrides: Partial<NewRecurringExpense> = {},
): NewRecurringExpense {
  return {
    name: "Rent",
    category: "housing",
    amountMinor: 145000,
    dayOfMonth: 1,
    startsIn: "2026-12",
    endsIn: null,
    note: null,
    ...overrides,
  };
}

const keepPaidOn = (previous: string | null) => previous;

describe("recurring expense repository", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates a bill with its first month", async () => {
    const user = await createTestUser();

    const first = await createRecurringExpense(
      user.id,
      buildBill({ dayOfMonth: 15 }),
      "2026-12-15",
    );

    expect(first).toMatchObject({
      name: "Rent",
      amountMinor: 145000,
      date: "2026-12-15",
      paidOn: "2026-12-15",
      recurringExpenseId: expect.any(String),
    });
    expect(await db.recurringExpense.count()).toBe(1);
  });

  it("fills in later months, due on the bill's day and unpaid", async () => {
    const user = await createTestUser();
    await createRecurringExpense(user.id, buildBill({ dayOfMonth: 31 }), null);

    await ensureRecurringExpensesForMonth(user.id, "2027-02");

    expect(await listExpensesForMonth(user.id, "2027-02")).toEqual([
      expect.objectContaining({
        name: "Rent",
        date: "2027-02-28",
        paidOn: null,
      }),
    ]);
  });

  it("never fills in a month twice, even when asked at the same time", async () => {
    const user = await createTestUser();
    await createRecurringExpense(user.id, buildBill(), null);

    await Promise.all([
      ensureRecurringExpensesForMonth(user.id, "2027-01"),
      ensureRecurringExpensesForMonth(user.id, "2027-01"),
    ]);
    await ensureRecurringExpensesForMonth(user.id, "2027-01");
    await ensureRecurringExpensesForMonth(user.id, "2026-12");

    expect(await listExpensesForMonth(user.id, "2027-01")).toHaveLength(1);
    expect(await listExpensesForMonth(user.id, "2026-12")).toHaveLength(1);
  });

  it("doesn't fill in months before a bill starts", async () => {
    const user = await createTestUser();
    await createRecurringExpense(user.id, buildBill(), null);

    await ensureRecurringExpensesForMonth(user.id, "2026-11");

    expect(await listExpensesForMonth(user.id, "2026-11")).toEqual([]);
  });

  it("only fills in the person's own bills", async () => {
    const owner = await createTestUser();
    const someoneElse = await createTestUser();
    await createRecurringExpense(someoneElse.id, buildBill(), null);

    await ensureRecurringExpensesForMonth(owner.id, "2027-01");

    expect(await db.expense.count({ where: { userId: owner.id } })).toBe(0);
  });

  describe("editing this and future months", () => {
    it("updates the bill and later unpaid months, but not paid or earlier ones", async () => {
      const user = await createTestUser();
      const december = await createRecurringExpense(
        user.id,
        buildBill({ startsIn: "2026-12" }),
        "2026-12-01",
      );
      for (const month of ["2027-01", "2027-02", "2027-03"]) {
        await ensureRecurringExpensesForMonth(user.id, month);
      }
      const [january] = await listExpensesForMonth(user.id, "2027-01");
      const [march] = await listExpensesForMonth(user.id, "2027-03");
      await markExpensePaid(user.id, march!.id, (date) => date);

      await updateRecurringExpenseFromMonth(
        user.id,
        january!.id,
        {
          name: "Rent (new lease)",
          category: "housing",
          amountMinor: 150000,
          date: "2027-01-31",
          note: null,
        },
        keepPaidOn,
      );

      expect(await findExpense(user.id, december.id)).toMatchObject({
        name: "Rent",
        amountMinor: 145000,
      });
      expect(await findExpense(user.id, january!.id)).toMatchObject({
        name: "Rent (new lease)",
        amountMinor: 150000,
        date: "2027-01-31",
      });
      const [february] = await listExpensesForMonth(user.id, "2027-02");
      expect(february).toMatchObject({
        name: "Rent (new lease)",
        amountMinor: 150000,
        date: "2027-02-28",
      });
      expect(await findExpense(user.id, march!.id)).toMatchObject({
        name: "Rent",
        amountMinor: 145000,
      });

      // Months filled in from now on use the new terms.
      await ensureRecurringExpensesForMonth(user.id, "2027-04");
      expect(await listExpensesForMonth(user.id, "2027-04")).toEqual([
        expect.objectContaining({ amountMinor: 150000, date: "2027-04-30" }),
      ]);
    });

    it("returns null for a one-off expense or someone else's bill", async () => {
      const user = await createTestUser();
      const someoneElse = await createTestUser();
      const theirs = await createRecurringExpense(
        someoneElse.id,
        buildBill(),
        null,
      );

      expect(
        await updateRecurringExpenseFromMonth(
          user.id,
          theirs.id,
          {
            name: "Mine",
            category: "housing",
            amountMinor: 1,
            date: "2026-12-01",
            note: null,
          },
          keepPaidOn,
        ),
      ).toBeNull();
      expect((await findExpense(someoneElse.id, theirs.id))?.name).toBe("Rent");
    });
  });

  describe("marking paid", () => {
    it("records the payment date once and keeps it", async () => {
      const user = await createTestUser();
      const bill = await createRecurringExpense(user.id, buildBill(), null);

      await markExpensePaid(user.id, bill.id, () => "2026-12-03");
      await markExpensePaid(user.id, bill.id, () => "2026-12-09");

      expect((await findExpense(user.id, bill.id))?.paidOn).toBe("2026-12-03");
    });

    it("can't mark someone else's expense", async () => {
      const user = await createTestUser();
      const someoneElse = await createTestUser();
      const theirs = await createRecurringExpense(
        someoneElse.id,
        buildBill(),
        null,
      );

      expect(
        await markExpensePaid(user.id, theirs.id, () => "2026-12-03"),
      ).toBeNull();
      expect((await findExpense(someoneElse.id, theirs.id))?.paidOn).toBeNull();
    });
  });
});
