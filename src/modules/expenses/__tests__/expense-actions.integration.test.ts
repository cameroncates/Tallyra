import { beforeEach, describe, expect, it, vi } from "vitest";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  addExpense,
  editExpense,
  removeExpense,
} from "../application/expense-actions";
import {
  createExpense,
  findExpense,
  listExpensesForMonth,
} from "../data/expense-repository";
import type { ExpenseFormValues } from "../domain/expense-form";
import { buildNewExpense } from "./factories";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const refreshMock = vi.mocked(refresh);

function formValues(
  overrides: Partial<ExpenseFormValues> = {},
): ExpenseFormValues {
  return {
    name: "Groceries",
    amount: "212.35",
    category: "groceries",
    date: "2026-12-01",
    isPaid: true,
    note: "",
    ...overrides,
  };
}

async function signIn(currency = "USD") {
  const user = await createTestUser({ currency });
  getCurrentUserMock.mockResolvedValue(
    buildCurrentUser({ id: user.id, currency }),
  );
  return user;
}

describe("expense actions", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
    vi.useFakeTimers({
      now: new Date("2026-12-13T12:00:00Z"),
      toFake: ["Date"],
    });
  });

  describe("addExpense", () => {
    it("records a paid one-off expense and refreshes the page", async () => {
      const user = await signIn();

      expect(await addExpense(formValues({ note: "Weekly shop" }))).toEqual({
        ok: true,
      });

      expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([
        expect.objectContaining({
          name: "Groceries",
          amountMinor: 21235,
          paidOn: "2026-12-01",
          note: "Weekly shop",
          recurringExpenseId: null,
        }),
      ]);
      expect(refreshMock).toHaveBeenCalledOnce();
    });

    it("reads the amount in the person's own currency", async () => {
      const user = await signIn("JPY");

      await addExpense(formValues({ amount: "1,450" }));

      const [expense] = await listExpensesForMonth(user.id, "2026-12");
      expect(expense?.amountMinor).toBe(1450);
    });

    it("records an unpaid expense", async () => {
      const user = await signIn();

      await addExpense(formValues({ isPaid: false }));

      const [expense] = await listExpensesForMonth(user.id, "2026-12");
      expect(expense?.paidOn).toBeNull();
    });

    it("returns field errors and writes nothing for invalid input", async () => {
      const user = await signIn();

      expect(await addExpense(formValues({ amount: "abc" }))).toEqual({
        ok: false,
        fieldErrors: { amount: "Enter an amount like 12.50." },
      });
      // A shape error stops before the user is looked up, so the amount (which needs the
      // user's currency) isn't checked yet. The form validates everything in the browser
      // first; the server is the backstop.
      expect(await addExpense(formValues({ name: "", amount: "abc" }))).toEqual(
        {
          ok: false,
          fieldErrors: { name: "Give it a name." },
        },
      );
      expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([]);
      expect(refreshMock).not.toHaveBeenCalled();
    });

    it("rejects malformed input before looking up the user", async () => {
      expect(await addExpense({ name: 42 })).toMatchObject({ ok: false });
      expect(getCurrentUserMock).not.toHaveBeenCalled();
    });
  });

  describe("editExpense", () => {
    it("updates the expense and keeps its original payment date", async () => {
      const user = await signIn();
      const expense = await createExpense(
        user.id,
        buildNewExpense({ date: "2026-12-01", paidOn: "2026-12-02" }),
      );

      const result = await editExpense(
        expense.id,
        formValues({ name: "Big shop", amount: "250", date: "2026-12-03" }),
      );

      expect(result).toEqual({ ok: true });
      expect(await findExpense(user.id, expense.id)).toMatchObject({
        name: "Big shop",
        amountMinor: 25000,
        date: "2026-12-03",
        paidOn: "2026-12-02",
      });
    });

    it("marks a bill paid today when its due date is still ahead", async () => {
      const user = await signIn();
      const bill = await createExpense(
        user.id,
        buildNewExpense({ date: "2026-12-20", paidOn: null }),
      );

      await editExpense(
        bill.id,
        formValues({ date: "2026-12-20", isPaid: true }),
      );

      expect((await findExpense(user.id, bill.id))?.paidOn).toBe("2026-12-13");
    });

    it("can't touch someone else's expense", async () => {
      await signIn();
      const someoneElse = await createTestUser();
      const theirs = await createExpense(someoneElse.id, buildNewExpense());

      expect(
        await editExpense(theirs.id, formValues({ name: "Mine now" })),
      ).toEqual({
        ok: false,
        formError: "This expense no longer exists. It may have been deleted.",
      });
      expect((await findExpense(someoneElse.id, theirs.id))?.name).toBe(
        "Groceries",
      );
    });
  });

  describe("removeExpense", () => {
    it("deletes a one-off expense", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      expect(await removeExpense(expense.id)).toEqual({ ok: true });
      expect(await findExpense(user.id, expense.id)).toBeNull();
      expect(refreshMock).toHaveBeenCalledOnce();
    });

    it("can't delete someone else's expense", async () => {
      await signIn();
      const someoneElse = await createTestUser();
      const theirs = await createExpense(someoneElse.id, buildNewExpense());

      expect(await removeExpense(theirs.id)).toMatchObject({ ok: false });
      expect(await findExpense(someoneElse.id, theirs.id)).not.toBeNull();
    });

    it("refuses to delete a month of a recurring bill", async () => {
      const user = await signIn();
      const bill = await db.recurringExpense.create({
        data: {
          userId: user.id,
          name: "Rent",
          category: "housing",
          amountMinor: BigInt(145000),
          dayOfMonth: 1,
          startsOn: new Date("2026-12-01"),
        },
      });
      const instance = await db.expense.create({
        data: {
          userId: user.id,
          name: "Rent",
          category: "housing",
          amountMinor: BigInt(145000),
          date: new Date("2026-12-01"),
          recurringExpenseId: bill.id,
          recurringPeriod: new Date("2026-12-01"),
        },
      });

      expect(await removeExpense(instance.id)).toMatchObject({
        ok: false,
        formError: expect.stringContaining("recurring bill"),
      });
      expect(await findExpense(user.id, instance.id)).not.toBeNull();
    });
  });
});
