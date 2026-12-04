import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import { getExpenseYear } from "../application/get-expense-year";
import { deleteExpense } from "../data/expense-deletion-repository";
import {
  createExpense,
  listExpensesForMonth,
} from "../data/expense-repository";
import {
  createRecurringExpense,
  ensureRecurringExpensesForMonth,
} from "../data/recurring-expense-repository";
import { buildNewExpense } from "./factories";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const WORKING_MONTH = "2026-12";

const RENT = {
  name: "Rent",
  category: "housing",
  amountMinor: 145000,
  dayOfMonth: 1,
  startsIn: "2026-10",
  endsIn: null,
  note: null,
} as const;

async function signIn() {
  const user = await createTestUser();
  getCurrentUserMock.mockResolvedValue(buildCurrentUser({ id: user.id }));
  return user;
}

function monthOf(
  year: Awaited<ReturnType<typeof getExpenseYear>>,
  month: string,
) {
  const found = year.months.find((entry) => entry.month === month);
  if (!found) {
    throw new Error(`No ${month}`);
  }
  return found;
}

describe("getExpenseYear", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("returns January to December, each with where it stands", async () => {
    await signIn();

    const year = await getExpenseYear(2026, WORKING_MONTH);

    expect(year.months.map((month) => month.month)).toHaveLength(12);
    expect(monthOf(year, "2026-11").status).toBe("past");
    expect(monthOf(year, "2026-12").status).toBe("current");
    expect(year.currentMonth).toBe("2026-12");
  });

  it("fills in bills for months never opened, so the year adds up", async () => {
    const user = await signIn();
    await createRecurringExpense(user.id, RENT, "2026-10-01");
    await createExpense(
      user.id,
      buildNewExpense({
        name: "Groceries",
        amountMinor: 20000,
        date: "2026-11-06",
      }),
    );

    const year = await getExpenseYear(2026, WORKING_MONTH);

    expect(
      monthOf(year, "2026-11")
        .expenses.map((e) => e.name)
        .sort(),
    ).toEqual(["Groceries", "Rent"]);
    expect(monthOf(year, "2026-12").summary.totalMinor).toBe(145000);
    expect(year.summary).toMatchObject({
      monthCount: 12,
      totalMinor: 3 * 145000 + 20000,
      billsMinor: 3 * 145000,
    });
    // Filled in for real, just as opening those months would.
    expect(await listExpensesForMonth(user.id, "2026-11")).toHaveLength(2);
  });

  it("plans upcoming months from the bills without saving anything", async () => {
    const user = await signIn();
    await createRecurringExpense(user.id, RENT, "2026-10-01");
    const before = await db.expense.count();

    const year = await getExpenseYear(2027, WORKING_MONTH);

    expect(year.months.every((month) => month.status === "upcoming")).toBe(
      true,
    );
    expect(monthOf(year, "2027-03").expenses).toEqual([
      expect.objectContaining({
        id: expect.stringMatching(/^planned:/),
        name: "Rent",
        date: "2027-03-01",
        paidOn: null,
      }),
    ]);
    expect(year.summary.monthCount).toBe(0);
    expect(year.summary.totalMinor).toBe(0);
    expect(await db.expense.count()).toBe(before);
    expect(await listExpensesForMonth(user.id, "2027-03")).toEqual([]);
  });

  it("counts what's spent ahead, but not bills created by opening a month", async () => {
    const user = await signIn();
    await createRecurringExpense(user.id, RENT, "2026-10-01");
    await ensureRecurringExpensesForMonth(user.id, "2027-02");
    await createExpense(
      user.id,
      buildNewExpense({
        name: "Flights",
        category: "travel",
        amountMinor: 64000,
        date: "2027-02-10",
        paidOn: null,
      }),
    );

    const year = await getExpenseYear(2027, WORKING_MONTH);

    expect(year.summary).toMatchObject({
      monthCount: 2,
      totalMinor: 64000,
      billsMinor: 0,
    });
  });

  it("follows the working month, not the calendar", async () => {
    const user = await signIn();
    await createRecurringExpense(user.id, RENT, "2026-10-01");

    const year = await getExpenseYear(2027, "2027-01");

    expect(monthOf(year, "2027-01").status).toBe("current");
    expect(monthOf(year, "2027-01").expenses).toEqual([
      expect.objectContaining({
        name: "Rent",
        id: expect.not.stringMatching(/^planned:/),
      }),
    ]);
    expect(year.summary.totalMinor).toBe(145000);
  });

  it("doesn't plan a bill month that was deleted, or one already opened, twice", async () => {
    const user = await signIn();
    await createRecurringExpense(user.id, RENT, "2026-10-01");
    await ensureRecurringExpensesForMonth(user.id, "2027-02");
    await ensureRecurringExpensesForMonth(user.id, "2027-03");
    const [february] = await listExpensesForMonth(user.id, "2027-02");
    await deleteExpense(user.id, february!.id, "thisMonth");

    const year = await getExpenseYear(2027, WORKING_MONTH);

    expect(monthOf(year, "2027-02").expenses).toEqual([]);
    expect(monthOf(year, "2027-03").expenses).toEqual([
      expect.objectContaining({
        name: "Rent",
        id: expect.not.stringMatching(/^planned:/),
      }),
    ]);
    expect(monthOf(year, "2027-04").expenses).toHaveLength(1);
  });

  it("stops planning a bill after it ends", async () => {
    const user = await signIn();
    await createRecurringExpense(
      user.id,
      { ...RENT, endsIn: "2027-01" },
      "2026-10-01",
    );

    const year = await getExpenseYear(2027, WORKING_MONTH);

    expect(monthOf(year, "2027-01").expenses).toHaveLength(1);
    expect(monthOf(year, "2027-02").expenses).toEqual([]);
  });

  it("never shows someone else's expenses or bills", async () => {
    await signIn();
    const someoneElse = await createTestUser();
    await createRecurringExpense(someoneElse.id, RENT, "2026-10-01");

    const year = await getExpenseYear(2026, WORKING_MONTH);
    const nextYear = await getExpenseYear(2027, WORKING_MONTH);

    expect(year.months.flatMap((month) => month.expenses)).toEqual([]);
    expect(nextYear.months.flatMap((month) => month.expenses)).toEqual([]);
  });
});
