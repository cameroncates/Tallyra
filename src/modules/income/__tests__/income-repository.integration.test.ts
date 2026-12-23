import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  createIncome,
  createRecurringIncome,
  deleteIncome,
  ensureRecurringIncomesForMonth,
  findIncome,
  listIncomesForMonth,
  listRecentIncomesForSuggestions,
  markIncomeNotReceived,
  markIncomeReceived,
  restoreIncomeDeletion,
  updateIncome,
  updateRecurringIncomeFromMonth,
} from "../data/income-repository";
import { buildNewIncome } from "./factories";

const SALARY_SOURCE = {
  name: "Salary",
  amountMinor: 90000000,
  dayOfMonth: 1,
  startsIn: "2026-12",
  endsIn: null,
  note: null,
} as const;

const keepReceivedOn = (previous: string | null) => previous;

/** A salary from December, with January and February filled in too. */
async function salaryThroughFebruary(userId: string) {
  const december = await createRecurringIncome(
    userId,
    SALARY_SOURCE,
    "2026-12-01",
  );
  await ensureRecurringIncomesForMonth(userId, "2027-01");
  await ensureRecurringIncomesForMonth(userId, "2027-02");
  return december;
}

async function onlyIncomeIn(userId: string, month: string) {
  const [income, ...rest] = await listIncomesForMonth(userId, month);
  expect(rest).toEqual([]);
  return income;
}

describe("income repository", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("records an entry and reads it back exactly", async () => {
    const user = await createTestUser();
    const income = await createIncome(
      user.id,
      buildNewIncome({ note: "After tax" }),
    );

    expect(await findIncome(user.id, income.id)).toEqual({
      id: income.id,
      name: "Salary",
      amountMinor: 90000000,
      date: "2026-12-01",
      receivedOn: "2026-12-01",
      note: "After tax",
      recurringIncomeId: null,
      carriedFrom: null,
    });
  });

  it("lists one month's income, and only the owner's", async () => {
    const user = await createTestUser();
    const someoneElse = await createTestUser();
    await createIncome(user.id, buildNewIncome({ date: "2026-12-31" }));
    await createIncome(user.id, buildNewIncome({ date: "2027-01-01" }));
    await createIncome(someoneElse.id, buildNewIncome());

    const december = await listIncomesForMonth(user.id, "2026-12");
    expect(december.map((income) => income.date)).toEqual(["2026-12-31"]);
  });

  it("fills in a recurring income once per month, however often it's asked", async () => {
    const user = await createTestUser();
    const december = await createRecurringIncome(
      user.id,
      { ...SALARY_SOURCE, dayOfMonth: 31 },
      null,
    );

    await Promise.all([
      ensureRecurringIncomesForMonth(user.id, "2027-02"),
      ensureRecurringIncomesForMonth(user.id, "2027-02"),
    ]);
    await ensureRecurringIncomesForMonth(user.id, "2026-11");

    expect(december).toMatchObject({ date: "2026-12-31", receivedOn: null });
    expect(await onlyIncomeIn(user.id, "2027-02")).toMatchObject({
      name: "Salary",
      date: "2027-02-28",
      receivedOn: null,
      recurringIncomeId: december.recurringIncomeId,
    });
    expect(await listIncomesForMonth(user.id, "2026-11")).toEqual([]);
  });

  it("marks an entry received today and back again", async () => {
    const user = await createTestUser();
    const income = await createIncome(
      user.id,
      buildNewIncome({ date: "2026-12-28", receivedOn: null }),
    );

    expect(await markIncomeReceived(user.id, income.id, "2026-12-23")).toBe(
      true,
    );
    // Already in: a second tap keeps the day it came.
    await markIncomeReceived(user.id, income.id, "2026-12-24");
    expect((await findIncome(user.id, income.id))?.receivedOn).toBe(
      "2026-12-23",
    );

    expect(await markIncomeNotReceived(user.id, income.id)).toBe(true);
    expect((await findIncome(user.id, income.id))?.receivedOn).toBeNull();
  });

  it("never touches someone else's income", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const income = await createIncome(owner.id, buildNewIncome());

    expect(await markIncomeNotReceived(intruder.id, income.id)).toBe(false);
    expect(await deleteIncome(intruder.id, income.id, "thisMonth")).toBeNull();
    expect(
      await updateIncome(
        intruder.id,
        income.id,
        { ...buildNewIncome(), name: "Mine now" },
        keepReceivedOn,
      ),
    ).toBeNull();
    expect(await findIncome(owner.id, income.id)).toMatchObject({
      name: "Salary",
      receivedOn: "2026-12-01",
    });
  });

  it("edits only one month unless asked for the months after it", async () => {
    const user = await createTestUser();
    const december = await salaryThroughFebruary(user.id);
    const january = await onlyIncomeIn(user.id, "2027-01");
    const raise = {
      name: "Salary",
      amountMinor: 95000000,
      date: "2027-01-05",
      note: null,
    };

    await updateIncome(user.id, december.id, raise, keepReceivedOn);
    expect(await onlyIncomeIn(user.id, "2027-02")).toMatchObject({
      amountMinor: 90000000,
    });

    await updateRecurringIncomeFromMonth(
      user.id,
      january!.id,
      raise,
      keepReceivedOn,
    );
    expect(await onlyIncomeIn(user.id, "2027-02")).toMatchObject({
      amountMinor: 95000000,
      date: "2027-02-05",
    });
    // Later months filled in from now on use the new amount and day too.
    await ensureRecurringIncomesForMonth(user.id, "2027-03");
    expect(await onlyIncomeIn(user.id, "2027-03")).toMatchObject({
      amountMinor: 95000000,
      date: "2027-03-05",
    });
  });

  it("deletes a single month without it coming back", async () => {
    const user = await createTestUser();
    await salaryThroughFebruary(user.id);
    const january = await onlyIncomeIn(user.id, "2027-01");

    const deletionId = await deleteIncome(user.id, january!.id, "thisMonth");
    await ensureRecurringIncomesForMonth(user.id, "2027-01");

    expect(deletionId).toEqual(expect.any(String));
    expect(await listIncomesForMonth(user.id, "2027-01")).toEqual([]);
    expect(await listIncomesForMonth(user.id, "2027-02")).toHaveLength(1);

    expect(await restoreIncomeDeletion(user.id, deletionId!)).toBe(true);
    expect(await onlyIncomeIn(user.id, "2027-01")).toMatchObject({
      id: january!.id,
    });
  });

  it("deletes a month and the ones after it, and Undo puts it all back", async () => {
    const user = await createTestUser();
    await salaryThroughFebruary(user.id);
    const january = await onlyIncomeIn(user.id, "2027-01");

    const deletionId = await deleteIncome(user.id, january!.id, "futureMonths");
    await ensureRecurringIncomesForMonth(user.id, "2027-03");

    expect(await listIncomesForMonth(user.id, "2027-01")).toEqual([]);
    expect(await listIncomesForMonth(user.id, "2027-02")).toEqual([]);
    expect(await listIncomesForMonth(user.id, "2027-03")).toEqual([]);
    // December came in already: it's history and stays.
    expect(await listIncomesForMonth(user.id, "2026-12")).toHaveLength(1);

    await restoreIncomeDeletion(user.id, deletionId!);
    await ensureRecurringIncomesForMonth(user.id, "2027-03");
    expect(await listIncomesForMonth(user.id, "2027-02")).toHaveLength(1);
    expect(await listIncomesForMonth(user.id, "2027-03")).toHaveLength(1);
    const source = await db.recurringIncome.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(source).toMatchObject({
      endsOn: null,
      endedByDeletionId: null,
      previousEndsOn: null,
    });
  });

  it("suggests recent names with their amounts, newest first", async () => {
    const user = await createTestUser();
    await createIncome(user.id, buildNewIncome({ date: "2026-11-01" }));
    await createIncome(
      user.id,
      buildNewIncome({
        name: "Freelance",
        amountMinor: 12000000,
        date: "2026-12-14",
      }),
    );

    expect(await listRecentIncomesForSuggestions(user.id)).toEqual([
      { name: "Freelance", amountMinor: 12000000 },
      { name: "Salary", amountMinor: 90000000 },
    ]);
  });
});
