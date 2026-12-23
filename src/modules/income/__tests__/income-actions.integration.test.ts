import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  getIncomeMonth,
  getIncomeSuggestions,
} from "../application/get-income-month";
import {
  addIncome,
  editIncome,
  markNotReceived,
  markReceived,
  removeIncome,
  undoRemoveIncome,
} from "../application/income-actions";
import { listIncomesForMonth } from "../data/income-repository";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const TODAY = "2026-12-23";

/** Pakistani rupees: no decimals, so "250,000" is 250000. */
async function signIn() {
  const user = await createTestUser({ currency: "PKR" });
  getCurrentUserMock.mockResolvedValue(
    buildCurrentUser({ id: user.id, currency: "PKR" }),
  );
  return user;
}

const SALARY_VALUES = {
  name: "Salary",
  amount: "250,000",
  date: "2026-12-01",
  isReceived: true,
  note: "",
  repeatMonthly: true,
};

async function onlyIncomeIn(userId: string, month: string) {
  const incomes = await listIncomesForMonth(userId, month);
  expect(incomes).toHaveLength(1);
  return incomes[0]!;
}

describe("income actions", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds a recurring salary that the next month already expects", async () => {
    const user = await signIn();

    expect(await addIncome(SALARY_VALUES)).toEqual({ ok: true });

    expect(await onlyIncomeIn(user.id, "2026-12")).toMatchObject({
      name: "Salary",
      amountMinor: 250000,
      receivedOn: "2026-12-01",
    });
    const january = await getIncomeMonth("2027-01");
    expect(january).toMatchObject({
      receivedMinor: 0,
      expectedMinor: 250000,
      totalMinor: 250000,
    });
    expect(january.incomes[0]).toMatchObject({
      date: "2027-01-01",
      receivedOn: null,
    });
  });

  it("records income received ahead of its date as received today", async () => {
    const user = await signIn();

    await addIncome({
      ...SALARY_VALUES,
      name: "Bonus",
      date: "2026-12-30",
      repeatMonthly: false,
    });

    expect(await onlyIncomeIn(user.id, "2026-12")).toMatchObject({
      receivedOn: TODAY,
      recurringIncomeId: null,
    });
  });

  it("refuses what isn't valid before touching the database", async () => {
    expect(
      await addIncome({ ...SALARY_VALUES, name: "", amount: "abc" }),
    ).toEqual({
      ok: false,
      // The amount is read only once the shape is right and the currency is known.
      fieldErrors: { name: "Where does it come from?" },
    });
    expect(getCurrentUserMock).not.toHaveBeenCalled();
  });

  it("marks an entry received, then not received", async () => {
    const user = await signIn();
    await addIncome({
      ...SALARY_VALUES,
      date: "2026-12-28",
      isReceived: false,
    });
    const income = await onlyIncomeIn(user.id, "2026-12");

    expect(await markReceived(income.id)).toEqual({ ok: true });
    expect((await onlyIncomeIn(user.id, "2026-12")).receivedOn).toBe(TODAY);
    expect(await markNotReceived(income.id)).toEqual({ ok: true });
    expect((await onlyIncomeIn(user.id, "2026-12")).receivedOn).toBeNull();
  });

  it("edits this and future months of a recurring income", async () => {
    const user = await signIn();
    await addIncome(SALARY_VALUES);
    await getIncomeMonth("2027-01");
    const december = await onlyIncomeIn(user.id, "2026-12");

    expect(
      await editIncome(december.id, {
        ...SALARY_VALUES,
        amount: "275,000",
        applyTo: "futureMonths",
      }),
    ).toEqual({ ok: true });

    expect(await onlyIncomeIn(user.id, "2026-12")).toMatchObject({
      amountMinor: 275000,
      receivedOn: "2026-12-01",
    });
    expect(await onlyIncomeIn(user.id, "2027-01")).toMatchObject({
      amountMinor: 275000,
    });
  });

  it("deletes and undoes, and says so when there's nothing to find", async () => {
    const user = await signIn();
    await addIncome({ ...SALARY_VALUES, repeatMonthly: false });
    const income = await onlyIncomeIn(user.id, "2026-12");

    const removed = await removeIncome(income.id);
    expect(removed).toEqual({ ok: true, deletionId: expect.any(String) });
    expect(await listIncomesForMonth(user.id, "2026-12")).toEqual([]);
    expect(await removeIncome(income.id)).toEqual({
      ok: false,
      formError: "This income no longer exists. It may have been deleted.",
    });

    if (!removed.ok) {
      throw new Error("Expected the delete to succeed");
    }
    expect(await undoRemoveIncome(removed.deletionId)).toEqual({ ok: true });
    expect(await onlyIncomeIn(user.id, "2026-12")).toMatchObject({
      id: income.id,
    });
    expect(await undoRemoveIncome("not-a-deletion")).toEqual({
      ok: false,
      formError: "There's nothing to undo.",
    });
  });

  it("offers names used before", async () => {
    await signIn();
    await addIncome(SALARY_VALUES);

    expect(await getIncomeSuggestions()).toEqual([
      { name: "Salary", amountMinor: 250000 },
    ]);
  });
});
