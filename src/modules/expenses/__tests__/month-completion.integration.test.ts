import { beforeEach, describe, expect, it, vi } from "vitest";
import { refresh } from "next/cache";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  getCompletionPreview,
  getMonthCompletion,
  getMonthProgress,
} from "../application/get-month-completion";
import {
  completeMonth,
  reopenMonth,
} from "../application/month-completion-actions";
import {
  createExpense,
  findExpense,
  listExpensesForMonth,
  markExpensePaid,
  updateExpense,
} from "../data/expense-repository";
import { deleteExpense } from "../data/expense-deletion-repository";
import { createRecurringExpense } from "../data/recurring-expense-repository";
import {
  createIncome,
  createRecurringIncome,
  findIncome,
  listIncomesForMonth,
  markIncomeReceived,
} from "@/modules/income/data/income-repository";
import { buildNewIncome } from "@/modules/income/__tests__/factories";
import { buildNewExpense } from "./factories";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const getCurrentUserMock = vi.mocked(getCurrentUser);

async function signIn() {
  const user = await createTestUser();
  getCurrentUserMock.mockResolvedValue(buildCurrentUser({ id: user.id }));
  return user;
}

function today(date: string) {
  vi.setSystemTime(new Date(`${date}T12:00:00Z`));
}

/** December: a paid one-off, two unpaid one-offs and an unpaid bill. */
async function seedDecember(userId: string) {
  await createExpense(
    userId,
    buildNewExpense({
      name: "Groceries",
      date: "2026-12-06",
      paidOn: "2026-12-06",
    }),
  );
  const plumber = await createExpense(
    userId,
    buildNewExpense({
      name: "Plumber",
      category: "home",
      amountMinor: 18000,
      date: "2026-12-18",
      paidOn: null,
    }),
  );
  const carService = await createExpense(
    userId,
    buildNewExpense({
      name: "Car service",
      category: "transport",
      amountMinor: 15710,
      date: "2026-12-31",
      paidOn: null,
    }),
  );
  await createRecurringExpense(
    userId,
    {
      name: "Electricity",
      category: "utilities",
      amountMinor: 9640,
      dayOfMonth: 12,
      startsIn: "2026-12",
      endsIn: null,
      note: null,
    },
    null,
  );
  return { plumber, carService };
}

function namesAndDates(expenses: { name: string; date: string }[]) {
  return expenses.map(({ name, date }) => `${name} ${date}`);
}

describe("completing and reopening a month", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    today("2026-12-28");
  });

  it("carries unpaid one-offs to the same day next month and moves on to it", async () => {
    const user = await signIn();
    await seedDecember(user.id);

    expect(await completeMonth("2026-12")).toEqual({
      ok: true,
      carriedCount: 2,
      carriedIncomeCount: 0,
      nextMonth: "2027-01",
    });
    expect(refresh).toHaveBeenCalled();

    expect(
      namesAndDates(await listExpensesForMonth(user.id, "2026-12")),
    ).toEqual(["Groceries 2026-12-06", "Electricity 2026-12-12"]);
    const january = await listExpensesForMonth(user.id, "2027-01");
    // They count in January now, but keep their own due dates.
    expect(january.map(({ name, date, month }) => [name, date, month])).toEqual(
      [
        ["Plumber", "2026-12-18", "2027-01"],
        ["Car service", "2026-12-31", "2027-01"],
      ],
    );

    expect(await getMonthProgress("2026-12-28")).toEqual({
      calendarMonth: "2026-12",
      lastCompletedMonth: "2026-12",
      workingMonth: "2027-01",
    });
    expect(await getMonthCompletion("2026-12")).toEqual({
      completedOn: "2026-12-28",
      carriedCount: 2,
      carriedAmountMinor: 33710,
      returnableCount: 2,
      carriedIncomeCount: 0,
      returnableIncomeCount: 0,
    });
  });

  it("carries one-off income still expected, and reopening brings back what hasn't come in", async () => {
    const user = await signIn();
    const bonus = await createIncome(
      user.id,
      buildNewIncome({
        name: "Bonus",
        amountMinor: 50000,
        date: "2026-12-30",
        receivedOn: null,
      }),
    );
    const refund = await createIncome(
      user.id,
      buildNewIncome({
        name: "Refund",
        amountMinor: 2000,
        date: "2026-12-20",
        receivedOn: null,
      }),
    );
    await createIncome(user.id, buildNewIncome({ name: "Gift" }));
    // A recurring income's missed month stays, like a bill's.
    await createRecurringIncome(
      user.id,
      {
        name: "Salary",
        amountMinor: 90000000,
        dayOfMonth: 1,
        startsIn: "2026-12",
        endsIn: null,
        note: null,
      },
      null,
    );

    expect(await getCompletionPreview("2026-12")).toMatchObject({
      carriedIncomeCount: 2,
    });
    expect(await completeMonth("2026-12")).toEqual({
      ok: true,
      carriedCount: 0,
      carriedIncomeCount: 2,
      nextMonth: "2027-01",
    });
    expect(
      (await listIncomesForMonth(user.id, "2026-12")).map((i) => i.name),
    ).toEqual(["Gift", "Salary"]);
    expect(
      (await listIncomesForMonth(user.id, "2027-01")).map(
        ({ name, date, month }) => [name, date, month],
      ),
    ).toEqual([
      ["Refund", "2026-12-20", "2027-01"],
      ["Bonus", "2026-12-30", "2027-01"],
    ]);
    expect(await getMonthCompletion("2026-12")).toMatchObject({
      carriedIncomeCount: 2,
      returnableIncomeCount: 2,
    });

    // The refund came in during January, so it stays there.
    await markIncomeReceived(user.id, refund.id, "2027-01-05");
    expect(await reopenMonth("2026-12")).toEqual({
      ok: true,
      returnedCount: 0,
      returnedIncomeCount: 1,
    });
    expect(await findIncome(user.id, bonus.id)).toMatchObject({
      date: "2026-12-30",
      month: "2026-12",
    });
    expect(await findIncome(user.id, refund.id)).toMatchObject({
      date: "2026-12-20",
      month: "2027-01",
    });
  });

  it("keeps a carried bill in its new month when it's edited, unless its date moves later", async () => {
    const user = await signIn();
    const { plumber } = await seedDecember(user.id);
    await completeMonth("2026-12");
    const keepUnpaid = () => null;
    const changes = {
      name: "Plumber",
      category: "home" as const,
      amountMinor: 20000,
      date: "2026-12-18",
      note: null,
    };

    await updateExpense(user.id, plumber.id, changes, keepUnpaid);
    await updateExpense(
      user.id,
      plumber.id,
      { ...changes, date: "2026-12-20" },
      keepUnpaid,
    );
    expect(await findExpense(user.id, plumber.id)).toMatchObject({
      amountMinor: 20000,
      date: "2026-12-20",
      month: "2027-01",
    });

    await updateExpense(
      user.id,
      plumber.id,
      { ...changes, date: "2027-02-03" },
      keepUnpaid,
    );
    expect(await findExpense(user.id, plumber.id)).toMatchObject({
      date: "2027-02-03",
      month: "2027-02",
    });
  });

  it("refuses to complete a month twice, ahead of the calendar or out of turn", async () => {
    await signIn();

    // November is the missed month; anything older is out of turn.
    expect(await completeMonth("2026-10")).toMatchObject({ ok: false });
    expect(await completeMonth("2026-12")).toMatchObject({ ok: true });
    expect(await completeMonth("2026-12")).toMatchObject({ ok: false });
    // January is the working month now, but it hasn't started.
    expect(await completeMonth("2027-01")).toMatchObject({ ok: false });
    expect(await completeMonth("not-a-month")).toMatchObject({ ok: false });
  });

  it("reopening moves unpaid carried expenses back; paid ones stay where they were paid", async () => {
    const user = await signIn();
    const { plumber } = await seedDecember(user.id);
    await completeMonth("2026-12");
    await markExpensePaid(user.id, plumber.id, () => "2027-01-18");

    expect(await reopenMonth("2026-12")).toEqual({
      ok: true,
      returnedCount: 1,
      returnedIncomeCount: 0,
    });

    expect(
      namesAndDates(await listExpensesForMonth(user.id, "2026-12")),
    ).toEqual([
      "Groceries 2026-12-06",
      "Electricity 2026-12-12",
      "Car service 2026-12-31",
    ]);
    const january = await listExpensesForMonth(user.id, "2027-01");
    expect(january.map(({ name, date, month }) => [name, date, month])).toEqual(
      [["Plumber", "2026-12-18", "2027-01"]],
    );
    expect(await getMonthCompletion("2026-12")).toBeNull();
    expect((await getMonthProgress("2026-12-28")).workingMonth).toBe("2026-12");
  });

  it("doesn't count a deleted carried expense", async () => {
    const user = await signIn();
    const { carService } = await seedDecember(user.id);
    await completeMonth("2026-12");
    await deleteExpense(user.id, carService.id, "thisMonth");

    expect(await getMonthCompletion("2026-12")).toMatchObject({
      carriedCount: 1,
      carriedAmountMinor: 18000,
    });
    expect(await reopenMonth("2026-12")).toEqual({
      ok: true,
      returnedCount: 1,
      returnedIncomeCount: 0,
    });
  });

  it("only reopens the last completed month, while the calendar allows it", async () => {
    await signIn();
    await completeMonth("2026-12");

    expect(await reopenMonth("2026-11")).toMatchObject({ ok: false });

    today("2027-02-02");
    expect(await reopenMonth("2026-12")).toMatchObject({ ok: false });
  });

  it("completes a missed month once the next has started, without moving the current month", async () => {
    const user = await signIn();
    await seedDecember(user.id);
    today("2027-01-03");

    expect(await getCompletionPreview("2026-12")).toEqual({
      carriedCount: 2,
      carriedAmountMinor: 33710,
      unpaidBillCount: 1,
      carriedIncomeCount: 0,
    });
    expect(await completeMonth("2026-12")).toEqual({
      ok: true,
      carriedCount: 2,
      carriedIncomeCount: 0,
      nextMonth: "2027-01",
    });

    expect(
      namesAndDates(await listExpensesForMonth(user.id, "2027-01")),
    ).toEqual(["Plumber 2026-12-18", "Car service 2026-12-31"]);
    expect(await getMonthProgress("2027-01-03")).toEqual({
      calendarMonth: "2027-01",
      lastCompletedMonth: "2026-12",
      workingMonth: "2027-01",
    });
    // Once completed it's no longer missed, and it can be undone while January lasts.
    expect(await completeMonth("2026-12")).toMatchObject({ ok: false });
    expect(await reopenMonth("2026-12")).toEqual({
      ok: true,
      returnedCount: 2,
      returnedIncomeCount: 0,
    });
  });

  it("can't complete a month missed longer ago", async () => {
    const user = await signIn();
    await seedDecember(user.id);
    today("2027-02-02");

    expect(await completeMonth("2026-12")).toMatchObject({ ok: false });
  });

  it("keeps each person's months apart", async () => {
    const owner = await signIn();
    await seedDecember(owner.id);
    await completeMonth("2026-12");

    await signIn();
    expect(await getMonthCompletion("2026-12")).toBeNull();
    expect(await reopenMonth("2026-12")).toMatchObject({ ok: false });
    expect((await listExpensesForMonth(owner.id, "2027-01")).length).toBe(2);
  });
});
