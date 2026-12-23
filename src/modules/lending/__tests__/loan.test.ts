import { describe, expect, it } from "vitest";
import {
  canWriteOff,
  checkLoanEdit,
  checkRepayment,
  isPastBackBy,
  lastRepayment,
  loanStatus,
  owedMinor,
  repaidMinor,
} from "../domain/loan";
import { buildLoan, buildRepayment } from "./factories";

const partlyRepaid = buildLoan({
  amountMinor: 1300000,
  repayments: [
    buildRepayment({ amountMinor: 500000, paidOn: "2026-12-15" }),
    buildRepayment({ amountMinor: 300000, paidOn: "2027-01-10" }),
  ],
});

describe("what a loan owes", () => {
  it("counts only repayments made by the given day", () => {
    expect(repaidMinor(partlyRepaid, "2026-12-14")).toBe(0);
    expect(repaidMinor(partlyRepaid, "2026-12-31")).toBe(500000);
    expect(repaidMinor(partlyRepaid, "2027-01-31")).toBe(800000);
  });

  it("owes what was lent, less what came back", () => {
    expect(owedMinor(partlyRepaid, "2026-12-31")).toBe(800000);
    expect(owedMinor(partlyRepaid, "2027-01-31")).toBe(500000);
    expect(loanStatus(partlyRepaid, "2027-01-31")).toBe("owed");
  });

  it("is repaid once everything came back", () => {
    const repaid = buildLoan({
      amountMinor: 200000,
      repayments: [buildRepayment({ amountMinor: 200000 })],
    });
    expect(owedMinor(repaid, "2026-12-31")).toBe(0);
    expect(loanStatus(repaid, "2026-12-31")).toBe("repaid");
  });

  it("owes nothing once the rest is written off, from that day on", () => {
    const writtenOff = {
      ...partlyRepaid,
      writeOff: { on: "2027-02-01", amountMinor: 500000 },
    };
    expect(owedMinor(writtenOff, "2027-01-31")).toBe(500000);
    expect(owedMinor(writtenOff, "2027-02-01")).toBe(0);
    expect(loanStatus(writtenOff, "2027-02-01")).toBe("writtenOff");
  });

  it("finds the latest repayment made by the given day", () => {
    expect(lastRepayment(partlyRepaid, "2026-12-31")?.paidOn).toBe(
      "2026-12-15",
    );
    expect(lastRepayment(partlyRepaid, "2027-01-31")?.paidOn).toBe(
      "2027-01-10",
    );
    expect(lastRepayment(partlyRepaid, "2026-12-01")).toBeNull();
  });
});

describe("isPastBackBy", () => {
  const promised = buildLoan({ backBy: "2026-12-15" });

  it("flags money still owed after the date they said", () => {
    expect(isPastBackBy(promised, "2026-12-15")).toBe(false);
    expect(isPastBackBy(promised, "2026-12-16")).toBe(true);
  });

  it("never flags a settled loan or one without a date", () => {
    const repaid = {
      ...promised,
      repayments: [buildRepayment({ amountMinor: 1300000 })],
    };
    expect(isPastBackBy(repaid, "2027-01-01")).toBe(false);
    expect(isPastBackBy(buildLoan({ backBy: null }), "2030-01-01")).toBe(false);
  });
});

describe("checkRepayment", () => {
  const today = "2026-12-22";

  it("accepts up to what's still owed", () => {
    expect(
      checkRepayment(
        partlyRepaid,
        { amountMinor: 800000, paidOn: "2026-12-20" },
        today,
      ),
    ).toBeNull();
  });

  it("refuses more than is owed, dates outside the loan, and settled loans", () => {
    expect(
      checkRepayment(
        partlyRepaid,
        { amountMinor: 800001, paidOn: today },
        today,
      ),
    ).toBe("too-much");
    expect(
      checkRepayment(
        partlyRepaid,
        { amountMinor: 100, paidOn: "2026-12-02" },
        today,
      ),
    ).toBe("before-lent");
    expect(
      checkRepayment(
        partlyRepaid,
        { amountMinor: 100, paidOn: "2026-12-23" },
        today,
      ),
    ).toBe("in-future");
    const settled = {
      ...partlyRepaid,
      writeOff: { on: "2026-12-20", amountMinor: 800000 },
    };
    expect(
      checkRepayment(settled, { amountMinor: 100, paidOn: today }, today),
    ).toBe("settled");
  });
});

describe("canWriteOff", () => {
  it("only writes off money still owed", () => {
    expect(canWriteOff(partlyRepaid, "2026-12-22")).toBe(true);
    const repaid = {
      ...partlyRepaid,
      repayments: [buildRepayment({ amountMinor: 1300000 })],
    };
    expect(canWriteOff(repaid, "2026-12-22")).toBe(false);
  });
});

describe("checkLoanEdit", () => {
  it("allows any edit that still fits what came back", () => {
    expect(
      checkLoanEdit(partlyRepaid, {
        amountMinor: 800000,
        lentOn: "2026-12-01",
      }),
    ).toBeNull();
  });

  it("refuses an amount below what was paid back, or a date after a repayment", () => {
    expect(
      checkLoanEdit(partlyRepaid, {
        amountMinor: 799999,
        lentOn: "2026-12-03",
      }),
    ).toBe("below-paid-back");
    expect(
      checkLoanEdit(partlyRepaid, {
        amountMinor: 1300000,
        lentOn: "2026-12-16",
      }),
    ).toBe("after-repayment");
  });

  it("keeps a written-off loan's amount", () => {
    const writtenOff = {
      ...partlyRepaid,
      writeOff: { on: "2027-02-01", amountMinor: 500000 },
    };
    expect(
      checkLoanEdit(writtenOff, { amountMinor: 1400000, lentOn: "2026-12-03" }),
    ).toBe("written-off");
    expect(
      checkLoanEdit(writtenOff, { amountMinor: 1300000, lentOn: "2026-12-03" }),
    ).toBeNull();
  });
});
