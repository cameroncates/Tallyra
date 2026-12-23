import { refresh } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { listExpensesForMonth } from "@/modules/expenses/data/expense-repository";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  getLendingMonth,
  getLoanPeople,
} from "../application/get-lending-month";
import {
  addLoan,
  editLoan,
  logRepayment,
  removeLoan,
  undoRemoveLoan,
  undoRepayment,
  undoWriteOffLoan,
  writeOff,
} from "../application/loan-actions";
import { findLoan, listLoansLentBy } from "../data/loan-repository";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const getCurrentUserMock = vi.mocked(getCurrentUser);
const TODAY = "2026-12-22";

/** Pakistani rupees: no decimals, so "13,000" is 13000. */
async function signIn() {
  const user = await createTestUser({ currency: "PKR" });
  getCurrentUserMock.mockResolvedValue(
    buildCurrentUser({ id: user.id, currency: "PKR" }),
  );
  return user;
}

const LOAN_VALUES = {
  person: "Mother",
  amount: "13,000",
  lentOn: "2026-12-03",
  backBy: "2027-02-28",
  note: "",
};

async function lendToMother(userId: string) {
  expect(await addLoan(LOAN_VALUES)).toEqual({ ok: true });
  const [loan] = await listLoansLentBy(userId, "2026-12-31");
  if (!loan) {
    throw new Error("Expected the loan to be saved");
  }
  return loan;
}

describe("loan actions", () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds a loan in the person's currency", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);

    expect(loan).toMatchObject({
      person: "Mother",
      amountMinor: 13000,
      lentOn: "2026-12-03",
      backBy: "2027-02-28",
      note: null,
    });
    expect(refresh).toHaveBeenCalled();
    expect(await getLoanPeople()).toEqual(["Mother"]);
  });

  it("explains a wrong loan field by field, before touching the database", async () => {
    await signIn();

    // The shape comes first; the amount is only read once it's right.
    expect(
      await addLoan({ ...LOAN_VALUES, person: "", amount: "abc" }),
    ).toEqual({
      ok: false,
      fieldErrors: { person: "Who did you lend it to?" },
    });
    expect(await addLoan({ ...LOAN_VALUES, amount: "abc" })).toEqual({
      ok: false,
      fieldErrors: { amount: "Enter an amount like 12.50." },
    });
    expect(await listLoansLentBy("any", "2030-01-01")).toEqual([]);
  });

  it("logs a repayment and says where a wrong one went wrong", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);

    expect(
      await logRepayment(loan.id, { amount: "5,000", paidOn: "2026-12-15" }),
    ).toMatchObject({ ok: true });
    expect(
      await logRepayment(loan.id, { amount: "9,000", paidOn: TODAY }),
    ).toEqual({
      ok: false,
      fieldErrors: { amount: "That's more than is still owed." },
    });
    expect(
      await logRepayment(loan.id, { amount: "1,000", paidOn: "2026-12-23" }),
    ).toEqual({
      ok: false,
      fieldErrors: { paidOn: "That date hasn't happened yet." },
    });

    const december = await getLendingMonth("2026-12", TODAY);
    expect(december).toMatchObject({ lentMinor: 13000, owedMinor: 8000 });
  });

  it("undoes a repayment", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);
    const logged = await logRepayment(loan.id, {
      amount: "5,000",
      paidOn: TODAY,
    });
    if (!logged.ok) {
      throw new Error("Expected the repayment to be logged");
    }

    expect(await undoRepayment(logged.repaymentId)).toEqual({ ok: true });
    expect((await findLoan(user.id, loan.id))?.repayments).toEqual([]);
  });

  it("refuses an edit below what was already paid back", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);
    await logRepayment(loan.id, { amount: "5,000", paidOn: "2026-12-15" });

    expect(
      await editLoan(loan.id, { ...LOAN_VALUES, amount: "4,000" }),
    ).toEqual({
      ok: false,
      fieldErrors: { amount: "That's less than has already been paid back." },
    });
    expect(
      await editLoan(loan.id, { ...LOAN_VALUES, person: "Mom", backBy: "" }),
    ).toEqual({ ok: true });
    expect(await findLoan(user.id, loan.id)).toMatchObject({
      person: "Mom",
      backBy: null,
    });
  });

  it("deletes a loan and brings it back", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);

    expect(await removeLoan(loan.id)).toEqual({ ok: true });
    expect((await getLendingMonth("2026-12", TODAY)).lentThisMonth).toEqual([]);
    expect(await undoRemoveLoan(loan.id)).toEqual({ ok: true });
    expect(
      (await getLendingMonth("2026-12", TODAY)).lentThisMonth,
    ).toHaveLength(1);
  });

  it("writes off what's left as this month's expense, and can undo it", async () => {
    const user = await signIn();
    const loan = await lendToMother(user.id);
    await logRepayment(loan.id, { amount: "5,000", paidOn: "2026-12-15" });

    expect(await writeOff(loan.id, { category: "family" })).toEqual({
      ok: true,
      amountMinor: 8000,
    });
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([
      expect.objectContaining({ amountMinor: 8000, category: "family" }),
    ]);
    expect((await getLendingMonth("2026-12", TODAY)).owedMinor).toBe(0);

    expect(await undoWriteOffLoan(loan.id)).toEqual({ ok: true });
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([]);
    expect((await getLendingMonth("2026-12", TODAY)).owedMinor).toBe(8000);
  });

  it("never acts on someone else's loan", async () => {
    const owner = await signIn();
    const loan = await lendToMother(owner.id);
    await signIn();

    expect(await removeLoan(loan.id)).toMatchObject({ ok: false });
    expect(
      await logRepayment(loan.id, { amount: "1", paidOn: TODAY }),
    ).toMatchObject({ ok: false });
    expect(await writeOff(loan.id, { category: "gifts" })).toMatchObject({
      ok: false,
    });
    expect((await findLoan(owner.id, loan.id))?.repayments).toEqual([]);
  });
});
