import { beforeEach, describe, expect, it, vi } from "vitest";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  addExpense,
  editExpense,
  markPaid,
  markUnpaid,
  removeExpense,
  undoRemoveExpense,
} from "../application/expense-actions";
import { getExpenseMonth } from "../application/get-expense-month";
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
    it("deletes a one-off expense at once, and undo brings it back", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      const result = await removeExpense(expense.id);

      expect(result).toEqual({ ok: true, deletionId: expect.any(String) });
      expect(await findExpense(user.id, expense.id)).toBeNull();
      expect(refreshMock).toHaveBeenCalledOnce();

      expect(
        await undoRemoveExpense(result.ok ? result.deletionId : ""),
      ).toEqual({ ok: true });
      expect(await findExpense(user.id, expense.id)).toEqual(expense);
    });

    it("can't delete someone else's expense", async () => {
      await signIn();
      const someoneElse = await createTestUser();
      const theirs = await createExpense(someoneElse.id, buildNewExpense());

      expect(await removeExpense(theirs.id)).toMatchObject({ ok: false });
      expect(await findExpense(someoneElse.id, theirs.id)).not.toBeNull();
    });

    it("rejects an unknown scope and a missing deletion", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      expect(await removeExpense(expense.id, "everything")).toMatchObject({
        ok: false,
      });
      expect(await findExpense(user.id, expense.id)).not.toBeNull();
      expect(await undoRemoveExpense("nope")).toEqual({
        ok: false,
        formError: "There's nothing to undo.",
      });
    });
  });

  describe("monthly bills", () => {
    it("adds a bill that fills in later months as they're opened", async () => {
      const user = await signIn();

      await addExpense(
        formValues({
          name: "Rent",
          amount: "1450",
          category: "housing",
          date: "2026-12-01",
          repeatMonthly: true,
        }),
      );

      const january = await getExpenseMonth("2027-01");
      expect(january.expenses).toEqual([
        expect.objectContaining({
          name: "Rent",
          amountMinor: 145000,
          date: "2027-01-01",
          paidOn: null,
          recurringExpenseId: expect.any(String),
        }),
      ]);
      expect(
        await db.recurringExpense.count({ where: { userId: user.id } }),
      ).toBe(1);
    });

    it("applies an edit to later months only when asked", async () => {
      await signIn();
      await addExpense(
        formValues({
          name: "Rent",
          amount: "1450",
          category: "housing",
          date: "2026-12-01",
          isPaid: false,
          repeatMonthly: true,
        }),
      );
      const [december] = (await getExpenseMonth("2026-12")).expenses;
      await getExpenseMonth("2027-01");

      await editExpense(
        december!.id,
        formValues({
          name: "Rent",
          amount: "1500",
          category: "housing",
          date: "2026-12-01",
          isPaid: false,
          applyTo: "thisMonth",
        }),
      );
      expect((await getExpenseMonth("2027-01")).expenses[0]?.amountMinor).toBe(
        145000,
      );

      await editExpense(
        december!.id,
        formValues({
          name: "Rent",
          amount: "1600",
          category: "housing",
          date: "2026-12-01",
          isPaid: false,
          applyTo: "futureMonths",
        }),
      );
      expect((await getExpenseMonth("2027-01")).expenses[0]?.amountMinor).toBe(
        160000,
      );
    });

    it("treats 'this and future months' on a one-off expense as a plain edit", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      expect(
        await editExpense(
          expense.id,
          formValues({ name: "Weekly shop", applyTo: "futureMonths" }),
        ),
      ).toEqual({ ok: true });
      expect((await findExpense(user.id, expense.id))?.name).toBe(
        "Weekly shop",
      );
    });

    it("deletes one month of a bill, or the bill from this month on", async () => {
      await signIn();
      await addExpense(
        formValues({
          name: "Gym",
          amount: "45",
          category: "fitness",
          isPaid: false,
          repeatMonthly: true,
        }),
      );
      await getExpenseMonth("2027-01");
      const [january] = (await getExpenseMonth("2027-01")).expenses;

      expect(await removeExpense(january!.id, "thisMonth")).toMatchObject({
        ok: true,
      });
      expect((await getExpenseMonth("2027-01")).expenses).toEqual([]);
      expect((await getExpenseMonth("2027-02")).expenses).toHaveLength(1);

      const [february] = (await getExpenseMonth("2027-02")).expenses;
      await removeExpense(february!.id, "futureMonths");
      expect((await getExpenseMonth("2027-02")).expenses).toEqual([]);
      expect((await getExpenseMonth("2027-05")).expenses).toEqual([]);
      expect((await getExpenseMonth("2026-12")).expenses).toHaveLength(1);
    });
  });

  describe("markPaid", () => {
    it("pays a bill today when its due date is still ahead", async () => {
      const user = await signIn();
      const bill = await createExpense(
        user.id,
        buildNewExpense({ date: "2026-12-20", paidOn: null }),
      );

      expect(await markPaid(bill.id)).toEqual({ ok: true });
      expect((await findExpense(user.id, bill.id))?.paidOn).toBe("2026-12-13");
    });

    it("pays an overdue bill today, not on its due date", async () => {
      const user = await signIn();
      const bill = await createExpense(
        user.id,
        buildNewExpense({ date: "2026-12-02", paidOn: null }),
      );

      await markPaid(bill.id);

      expect((await findExpense(user.id, bill.id))?.paidOn).toBe("2026-12-13");
    });

    it("can't pay someone else's expense", async () => {
      await signIn();
      const someoneElse = await createTestUser();
      const theirs = await createExpense(
        someoneElse.id,
        buildNewExpense({ paidOn: null }),
      );

      expect(await markPaid(theirs.id)).toMatchObject({ ok: false });
      expect((await findExpense(someoneElse.id, theirs.id))?.paidOn).toBeNull();
    });
  });

  describe("markUnpaid", () => {
    it("clears the payment date of a paid expense", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      expect(await markUnpaid(expense.id)).toEqual({ ok: true });
      expect((await findExpense(user.id, expense.id))?.paidOn).toBeNull();
      expect(refreshMock).toHaveBeenCalledOnce();
    });

    it("paying again records the new payment date", async () => {
      const user = await signIn();
      const expense = await createExpense(user.id, buildNewExpense());

      await markUnpaid(expense.id);
      await markPaid(expense.id);

      expect((await findExpense(user.id, expense.id))?.paidOn).toBe(
        "2026-12-13",
      );
    });

    it("can't touch someone else's or a deleted expense", async () => {
      const user = await signIn();
      const someoneElse = await createTestUser();
      const theirs = await createExpense(someoneElse.id, buildNewExpense());
      const mine = await createExpense(user.id, buildNewExpense());
      await removeExpense(mine.id);

      expect(await markUnpaid(theirs.id)).toMatchObject({ ok: false });
      expect(await markUnpaid(mine.id)).toMatchObject({ ok: false });
      expect((await findExpense(someoneElse.id, theirs.id))?.paidOn).toBe(
        "2026-12-01",
      );
    });
  });
});
