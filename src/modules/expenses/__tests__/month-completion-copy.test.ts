import { describe, expect, it } from "vitest";
import {
  carriedSummary,
  completeMonthDetail,
  completeMonthLaterDetail,
  monthCompletedMessage,
  monthReopenedMessage,
  reopenMonthDetail,
} from "../ui/month-completion-copy";

const DECEMBER = { month: "December", nextMonth: "January" };

describe("month completion copy", () => {
  it("says what completing will move and what stays", () => {
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 3,
          carriedAmountMinor: 41210,
          unpaidBillCount: 2,
          carriedIncomeCount: 0,
        },
        "$412.10",
        true,
      ),
    ).toBe(
      "Move 3 unpaid expenses ($412.10) to January. 2 unpaid bills stay in December. January becomes your current month.",
    );
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 1,
          carriedAmountMinor: 18000,
          unpaidBillCount: 1,
          carriedIncomeCount: 0,
        },
        "$180.00",
        true,
      ),
    ).toBe(
      "Move 1 unpaid expense ($180.00) to January. 1 unpaid bill stays in December. January becomes your current month.",
    );
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 0,
          carriedAmountMinor: 0,
          unpaidBillCount: 0,
          carriedIncomeCount: 0,
        },
        "$0.00",
        true,
      ),
    ).toBe("Nothing unpaid to move. January becomes your current month.");
  });

  it("counts expected income among what moves", () => {
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 2,
          carriedAmountMinor: 33710,
          unpaidBillCount: 0,
          carriedIncomeCount: 1,
        },
        "$337.10",
        true,
      ),
    ).toBe(
      "Move 2 unpaid expenses ($337.10) and 1 expected income to January. January becomes your current month.",
    );
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 0,
          carriedAmountMinor: 0,
          unpaidBillCount: 0,
          carriedIncomeCount: 2,
        },
        "$0.00",
        false,
      ),
    ).toBe("Move 2 expected incomes to January.");
  });

  it("doesn't change the current month when completing a missed month", () => {
    expect(
      completeMonthDetail(
        DECEMBER,
        {
          carriedCount: 2,
          carriedAmountMinor: 33710,
          unpaidBillCount: 1,
          carriedIncomeCount: 0,
        },
        "$337.10",
        false,
      ),
    ).toBe(
      "Move 2 unpaid expenses ($337.10) to January. 1 unpaid bill stays in December.",
    );
  });

  it("explains when a month can be completed", () => {
    expect(completeMonthLaterDetail("January")).toBe(
      "Available from January 1.",
    );
  });

  it("says what reopening brings back", () => {
    expect(
      reopenMonthDetail(DECEMBER, { expenseCount: 3, incomeCount: 0 }, true),
    ).toBe(
      "Bring back the 3 unpaid expenses moved to January. December becomes your current month again.",
    );
    expect(
      reopenMonthDetail(DECEMBER, { expenseCount: 0, incomeCount: 0 }, true),
    ).toBe("December becomes your current month again.");
    // A month completed after it ended: January stays the current month.
    expect(
      reopenMonthDetail(DECEMBER, { expenseCount: 2, incomeCount: 0 }, false),
    ).toBe("Bring back the 2 unpaid expenses moved to January.");
    expect(
      reopenMonthDetail(DECEMBER, { expenseCount: 0, incomeCount: 0 }, false),
    ).toBe("December is no longer marked completed.");
    expect(
      reopenMonthDetail(DECEMBER, { expenseCount: 1, incomeCount: 1 }, false),
    ).toBe(
      "Bring back the 1 unpaid expense and 1 expected income moved to January.",
    );
  });

  it("confirms what happened", () => {
    expect(
      monthCompletedMessage(DECEMBER, { expenseCount: 3, incomeCount: 0 }),
    ).toBe("December completed · 3 expenses moved to January");
    expect(
      monthCompletedMessage(DECEMBER, { expenseCount: 0, incomeCount: 0 }),
    ).toBe("December completed");
    expect(
      monthReopenedMessage("December", { expenseCount: 1, incomeCount: 0 }),
    ).toBe("December reopened · 1 expense moved back");
    expect(
      monthReopenedMessage("December", { expenseCount: 0, incomeCount: 0 }),
    ).toBe("December reopened");
    expect(
      monthCompletedMessage(DECEMBER, { expenseCount: 2, incomeCount: 1 }),
    ).toBe("December completed · 2 expenses and 1 income moved to January");
    expect(
      monthReopenedMessage("December", { expenseCount: 0, incomeCount: 2 }),
    ).toBe("December reopened · 2 incomes moved back");
  });

  it("summarizes what a completion carried", () => {
    expect(
      carriedSummary("January", {
        expenseCount: 3,
        amount: "$412.10",
        incomeCount: 0,
      }),
    ).toBe("3 unpaid expenses ($412.10) moved to January.");
    expect(
      carriedSummary("January", {
        expenseCount: 0,
        amount: "$0.00",
        incomeCount: 0,
      }),
    ).toBe("Nothing needed moving.");
    expect(
      carriedSummary("January", {
        expenseCount: 1,
        amount: "$80.00",
        incomeCount: 1,
      }),
    ).toBe("1 unpaid expense ($80.00) and 1 expected income moved to January.");
  });
});
