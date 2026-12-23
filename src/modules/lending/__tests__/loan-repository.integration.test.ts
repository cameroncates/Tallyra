import { beforeEach, describe, expect, it } from "vitest";
import { listExpensesForMonth } from "@/modules/expenses/data/expense-repository";
import { db } from "@/server/db";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import {
  addRepayment,
  createLoan,
  deleteLoan,
  findLoan,
  listLoanPeople,
  listLoansLentBy,
  removeRepayment,
  restoreLoan,
  undoWriteOff,
  updateLoan,
  writeOffLoan,
} from "../data/loan-repository";
import { buildNewLoan } from "./factories";

const TODAY = "2026-12-22";

describe("loan repository", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("records a loan and reads it back exactly", async () => {
    const user = await createTestUser();
    const loan = await createLoan(
      user.id,
      buildNewLoan({ backBy: "2027-02-28", note: "Clinic visit" }),
    );

    expect(await findLoan(user.id, loan.id)).toEqual({
      id: loan.id,
      person: "Mother",
      amountMinor: 1300000,
      lentOn: "2026-12-03",
      backBy: "2027-02-28",
      note: "Clinic visit",
      repayments: [],
      writeOff: null,
    });
  });

  it("lists loans lent by a date, and only the owner's", async () => {
    const user = await createTestUser();
    const someoneElse = await createTestUser();
    await createLoan(user.id, buildNewLoan({ lentOn: "2026-11-12" }));
    await createLoan(user.id, buildNewLoan({ lentOn: "2027-01-05" }));
    await createLoan(someoneElse.id, buildNewLoan());

    const lent = await listLoansLentBy(user.id, "2026-12-31");
    expect(lent.map((loan) => loan.lentOn)).toEqual(["2026-11-12"]);
  });

  it("logs partial repayments, oldest first, never more than is owed", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan());

    expect(
      await addRepayment(
        user.id,
        loan.id,
        { amountMinor: 300000, paidOn: "2026-12-20" },
        TODAY,
      ),
    ).toMatchObject({ ok: true });
    await addRepayment(
      user.id,
      loan.id,
      { amountMinor: 500000, paidOn: "2026-12-15" },
      TODAY,
    );
    expect(
      await addRepayment(
        user.id,
        loan.id,
        { amountMinor: 500001, paidOn: TODAY },
        TODAY,
      ),
    ).toEqual({ ok: false, error: "too-much" });

    const stored = await findLoan(user.id, loan.id);
    expect(stored?.repayments.map((repayment) => repayment.paidOn)).toEqual([
      "2026-12-15",
      "2026-12-20",
    ]);
  });

  it("never lets repayments made at the same moment exceed what's owed", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan({ amountMinor: 1000 }));

    const results = await Promise.all(
      [1, 2, 3].map(() =>
        addRepayment(
          user.id,
          loan.id,
          { amountMinor: 600, paidOn: TODAY },
          TODAY,
        ),
      ),
    );

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect((await findLoan(user.id, loan.id))?.repayments).toHaveLength(1);
  });

  it("removes a repayment logged by mistake", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan());
    const added = await addRepayment(
      user.id,
      loan.id,
      { amountMinor: 1000, paidOn: TODAY },
      TODAY,
    );
    if (!added.ok) {
      throw new Error("Expected the repayment to be added");
    }

    expect(await removeRepayment(user.id, added.repaymentId)).toBe(true);
    expect((await findLoan(user.id, loan.id))?.repayments).toEqual([]);
  });

  it("refuses edits that no longer fit what came back", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan());
    await addRepayment(
      user.id,
      loan.id,
      { amountMinor: 500000, paidOn: "2026-12-15" },
      TODAY,
    );

    expect(
      await updateLoan(user.id, loan.id, buildNewLoan({ amountMinor: 400000 })),
    ).toEqual({ ok: false, error: "below-paid-back" });
    expect(
      await updateLoan(user.id, loan.id, buildNewLoan({ person: "Mom" })),
    ).toEqual({ ok: true });
    expect((await findLoan(user.id, loan.id))?.person).toBe("Mom");
  });

  it("deletes a loan so Undo can bring it back", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan());

    expect(await deleteLoan(user.id, loan.id)).toBe(true);
    expect(await findLoan(user.id, loan.id)).toBeNull();
    expect(await listLoansLentBy(user.id, "2026-12-31")).toEqual([]);

    expect(await restoreLoan(user.id, loan.id)).toBe(true);
    expect(await findLoan(user.id, loan.id)).not.toBeNull();
  });

  it("writes off what's left as an expense, and can take it back", async () => {
    const user = await createTestUser();
    const loan = await createLoan(user.id, buildNewLoan());
    await addRepayment(
      user.id,
      loan.id,
      { amountMinor: 500000, paidOn: "2026-12-15" },
      TODAY,
    );

    expect(await writeOffLoan(user.id, loan.id, "family", TODAY)).toEqual({
      ok: true,
      amountMinor: 800000,
    });
    expect((await findLoan(user.id, loan.id))?.writeOff).toEqual({
      on: TODAY,
      amountMinor: 800000,
    });
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([
      expect.objectContaining({
        name: "Loan to Mother, written off",
        category: "family",
        amountMinor: 800000,
        date: TODAY,
        paidOn: TODAY,
      }),
    ]);
    expect(await writeOffLoan(user.id, loan.id, "family", TODAY)).toEqual({
      ok: false,
      error: "settled",
    });

    expect(await undoWriteOff(user.id, loan.id)).toBe(true);
    expect((await findLoan(user.id, loan.id))?.writeOff).toBeNull();
    expect(await listExpensesForMonth(user.id, "2026-12")).toEqual([]);
  });

  it("offers people lent to before, most recent first, each once", async () => {
    const user = await createTestUser();
    await createLoan(
      user.id,
      buildNewLoan({ person: "Ali", lentOn: "2026-10-05" }),
    );
    await createLoan(
      user.id,
      buildNewLoan({ person: "Mother", lentOn: "2026-11-01" }),
    );
    await createLoan(
      user.id,
      buildNewLoan({ person: "Mother", lentOn: "2026-12-03" }),
    );

    expect(await listLoanPeople(user.id)).toEqual(["Mother", "Ali"]);
  });

  it("never touches someone else's loan", async () => {
    const owner = await createTestUser();
    const intruder = await createTestUser();
    const loan = await createLoan(owner.id, buildNewLoan());

    expect(await findLoan(intruder.id, loan.id)).toBeNull();
    expect(await deleteLoan(intruder.id, loan.id)).toBe(false);
    expect(
      await addRepayment(
        intruder.id,
        loan.id,
        { amountMinor: 1, paidOn: TODAY },
        TODAY,
      ),
    ).toEqual({ ok: false, error: "not-found" });
    expect(await writeOffLoan(intruder.id, loan.id, "gifts", TODAY)).toEqual({
      ok: false,
      error: "not-found",
    });
    expect(await db.loanRepayment.count()).toBe(0);
  });
});
