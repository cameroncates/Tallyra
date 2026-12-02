import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  deleteExpense,
  restoreDeletion,
} from "../data/expense-deletion-repository";
import {
  createExpense,
  findExpense,
  listExpensesForMonth,
  markExpensePaid,
} from "../data/expense-repository";
import {
  createRecurringExpense,
  ensureRecurringExpensesForMonth,
} from "../data/recurring-expense-repository";
import { buildNewExpense } from "./factories";

const RENT = {
  name: "Rent",
  category: "housing",
  amountMinor: 145000,
  dayOfMonth: 1,
  startsIn: "2026-12",
  endsIn: null,
  note: null,
} as const;

/** A rent bill from December with January–March filled in; returns each month's id. */
async function rentThroughMarch(userId: string) {
  const december = await createRecurringExpense(userId, RENT, "2026-12-01");
  for (const month of ["2027-01", "2027-02", "2027-03"]) {
    await ensureRecurringExpensesForMonth(userId, month);
  }
  const idOf = async (month: string) =>
    (await listExpensesForMonth(userId, month))[0]!.id;
  return {
    december: december.id,
    january: await idOf("2027-01"),
    february: await idOf("2027-02"),
    march: await idOf("2027-03"),
  };
}

async function monthNames(userId: string, month: string) {
  return (await listExpensesForMonth(userId, month)).map((e) => e.name);
}

describe("expense deletion repository", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("moves a one-off expense out of every list, and undo brings it back", async () => {
    const user = await createTestUser();
    const expense = await createExpense(user.id, buildNewExpense());

    const deletionId = await deleteExpense(user.id, expense.id, "thisMonth");

    expect(deletionId).toEqual(expect.any(String));
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([]);
    expect(await findExpense(user.id, expense.id)).toBeNull();

    expect(await restoreDeletion(user.id, deletionId!)).toBe(true);
    expect(await findExpense(user.id, expense.id)).toEqual(expense);
    expect(await db.expenseDeletion.count()).toBe(0);
  });

  it("deletes one month of a bill without it being filled in again", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);

    await deleteExpense(user.id, months.january, "thisMonth");
    await ensureRecurringExpensesForMonth(user.id, "2027-01");

    expect(await monthNames(user.id, "2027-01")).toEqual([]);
    expect(await monthNames(user.id, "2027-02")).toEqual(["Rent"]);
    await ensureRecurringExpensesForMonth(user.id, "2027-04");
    expect(await monthNames(user.id, "2027-04")).toEqual(["Rent"]);
  });

  it("deletes this and later unpaid months, keeps paid ones, and ends the bill", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);
    await markExpensePaid(user.id, months.march, (date) => date);

    await deleteExpense(user.id, months.january, "futureMonths");

    expect(await monthNames(user.id, "2026-12")).toEqual(["Rent"]);
    expect(await monthNames(user.id, "2027-01")).toEqual([]);
    expect(await monthNames(user.id, "2027-02")).toEqual([]);
    expect(await monthNames(user.id, "2027-03")).toEqual(["Rent"]);
    await ensureRecurringExpensesForMonth(user.id, "2027-05");
    expect(await monthNames(user.id, "2027-05")).toEqual([]);
  });

  it("removes the whole bill when deleting from its first month", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);

    await deleteExpense(user.id, months.december, "futureMonths");

    for (const month of ["2026-12", "2027-01", "2027-02", "2027-03"]) {
      expect(await monthNames(user.id, month)).toEqual([]);
    }
    await ensureRecurringExpensesForMonth(user.id, "2027-06");
    expect(await monthNames(user.id, "2027-06")).toEqual([]);
  });

  it("never extends a bill that already ended earlier", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);
    await markExpensePaid(user.id, months.march, (date) => date);
    await deleteExpense(user.id, months.january, "futureMonths");

    // March was paid and kept; deleting it "from March on" mustn't bring back February.
    await deleteExpense(user.id, months.march, "futureMonths");
    await ensureRecurringExpensesForMonth(user.id, "2027-02");

    expect(await monthNames(user.id, "2027-02")).toEqual([]);
  });

  it("undoes ending a bill: its months come back and it continues", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);
    const deletionId = await deleteExpense(
      user.id,
      months.january,
      "futureMonths",
    );

    await restoreDeletion(user.id, deletionId!);

    for (const month of ["2027-01", "2027-02", "2027-03"]) {
      expect(await monthNames(user.id, month)).toEqual(["Rent"]);
    }
    await ensureRecurringExpensesForMonth(user.id, "2027-04");
    expect(await monthNames(user.id, "2027-04")).toEqual(["Rent"]);
  });

  it("undoes removing a whole bill", async () => {
    const user = await createTestUser();
    const months = await rentThroughMarch(user.id);
    const deletionId = await deleteExpense(
      user.id,
      months.december,
      "futureMonths",
    );

    await restoreDeletion(user.id, deletionId!);

    expect(await monthNames(user.id, "2026-12")).toEqual(["Rent"]);
    await ensureRecurringExpensesForMonth(user.id, "2027-04");
    expect(await monthNames(user.id, "2027-04")).toEqual(["Rent"]);
  });

  it("removes deleted items for good once their deletion is cleared", async () => {
    const user = await createTestUser();
    const expense = await createExpense(user.id, buildNewExpense());
    const deletionId = await deleteExpense(user.id, expense.id, "thisMonth");

    // What the 30-day cleanup will do.
    await db.expenseDeletion.delete({ where: { id: deletionId! } });

    expect(await db.expense.count()).toBe(0);
  });

  it("can't delete or restore someone else's items", async () => {
    const user = await createTestUser();
    const someoneElse = await createTestUser();
    const theirs = await createExpense(someoneElse.id, buildNewExpense());

    expect(await deleteExpense(user.id, theirs.id, "thisMonth")).toBeNull();
    const theirDeletion = await deleteExpense(
      someoneElse.id,
      theirs.id,
      "thisMonth",
    );
    expect(await restoreDeletion(user.id, theirDeletion!)).toBe(false);
    expect(await findExpense(someoneElse.id, theirs.id)).toBeNull();
  });
});
