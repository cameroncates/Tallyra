import { describe, expect, it } from "vitest";
import { hasLending, lendingMonth, loanCount } from "../domain/lending-month";
import { buildLoan, buildRepayment } from "./factories";

const TODAY = "2026-12-22";

const mother = buildLoan({
  person: "Mother",
  amountMinor: 1300000,
  lentOn: "2026-12-03",
  backBy: "2027-02-28",
  repayments: [buildRepayment({ amountMinor: 500000, paidOn: "2026-12-15" })],
});
const bilal = buildLoan({
  person: "Bilal",
  amountMinor: 600000,
  lentOn: "2026-11-12",
  backBy: "2026-12-15",
});
const ali = buildLoan({
  person: "Ali",
  amountMinor: 200000,
  lentOn: "2026-10-05",
  repayments: [buildRepayment({ amountMinor: 200000, paidOn: "2026-12-10" })],
});
const LOANS = [mother, bilal, ali];

describe("lendingMonth", () => {
  it("shows what was lent this month and what's still owed from before", () => {
    const december = lendingMonth(LOANS, "2026-12", TODAY);

    expect(december.lentThisMonth.map((line) => line.loan.person)).toEqual([
      "Mother",
    ]);
    expect(december.lentThisMonth[0]).toMatchObject({
      repaidMinor: 500000,
      owedMinor: 800000,
      status: "owed",
      pastBackBy: false,
    });
    expect(december.owedFromEarlier.map((line) => line.loan.person)).toEqual([
      "Bilal",
    ]);
    expect(december.owedFromEarlier[0]?.pastBackBy).toBe(true);
    expect(december.lentMinor).toBe(1300000);
    expect(december.owedMinor).toBe(1400000);
    expect(loanCount(december)).toBe(2);
  });

  it("lists earlier loans settled during the month, with what came in", () => {
    const december = lendingMonth(LOANS, "2026-12", TODAY);

    expect(december.settledThisMonth).toEqual([
      {
        loan: ali,
        status: "repaid",
        settledOn: "2026-12-10",
        receivedMinor: 200000,
      },
    ]);
    // Settled before, so it's gone the month after.
    expect(lendingMonth(LOANS, "2027-01", TODAY).settledThisMonth).toEqual([]);
  });

  it("keeps a loan showing month after month until it's settled", () => {
    const january = lendingMonth(LOANS, "2027-01", TODAY);

    expect(january.lentThisMonth).toEqual([]);
    expect(january.owedFromEarlier.map((line) => line.loan.person)).toEqual([
      "Bilal",
      "Mother",
    ]);
    expect(january.lentMinor).toBe(0);
    expect(january.owedMinor).toBe(1400000);
  });

  it("shows a past month as it stood at that month's end", () => {
    const november = lendingMonth(LOANS, "2026-11", TODAY);

    expect(november.lentThisMonth.map((line) => line.loan.person)).toEqual([
      "Bilal",
    ]);
    // Ali still owed everything at the end of November; Bilal's date was still ahead.
    expect(november.owedFromEarlier[0]).toMatchObject({
      owedMinor: 200000,
      lastRepayment: null,
    });
    expect(november.lentThisMonth[0]?.pastBackBy).toBe(false);
    expect(november.owedMinor).toBe(800000);
  });

  it("treats a write-off as settling the loan", () => {
    const writtenOff = {
      ...bilal,
      writeOff: { on: "2027-01-20", amountMinor: 600000 },
    };
    const january = lendingMonth([writtenOff], "2027-01", TODAY);

    expect(january.owedFromEarlier).toEqual([]);
    expect(january.settledThisMonth).toMatchObject([
      { status: "writtenOff", settledOn: "2027-01-20", receivedMinor: 0 },
    ]);
  });

  it("is empty for a month with nothing to do with lending", () => {
    const september = lendingMonth(LOANS, "2026-09", TODAY);
    expect(hasLending(september)).toBe(false);
    expect(september.owedMinor).toBe(0);
  });
});
