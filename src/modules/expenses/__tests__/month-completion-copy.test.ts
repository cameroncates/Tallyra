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
        { carriedCount: 3, carriedAmountMinor: 41210, unpaidBillCount: 2 },
        "$412.10",
        true,
      ),
    ).toBe(
      "Move 3 unpaid expenses ($412.10) to January. 2 unpaid bills stay in December. January becomes your current month.",
    );
    expect(
      completeMonthDetail(
        DECEMBER,
        { carriedCount: 1, carriedAmountMinor: 18000, unpaidBillCount: 1 },
        "$180.00",
        true,
      ),
    ).toBe(
      "Move 1 unpaid expense ($180.00) to January. 1 unpaid bill stays in December. January becomes your current month.",
    );
    expect(
      completeMonthDetail(
        DECEMBER,
        { carriedCount: 0, carriedAmountMinor: 0, unpaidBillCount: 0 },
        "$0.00",
        true,
      ),
    ).toBe("Nothing unpaid to move. January becomes your current month.");
  });

  it("doesn't change the current month when completing a missed month", () => {
    expect(
      completeMonthDetail(
        DECEMBER,
        { carriedCount: 2, carriedAmountMinor: 33710, unpaidBillCount: 1 },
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
    expect(reopenMonthDetail(DECEMBER, 3, true)).toBe(
      "Bring back the 3 unpaid expenses moved to January. December becomes your current month again.",
    );
    expect(reopenMonthDetail(DECEMBER, 0, true)).toBe(
      "December becomes your current month again.",
    );
    // A month completed after it ended: January stays the current month.
    expect(reopenMonthDetail(DECEMBER, 2, false)).toBe(
      "Bring back the 2 unpaid expenses moved to January.",
    );
    expect(reopenMonthDetail(DECEMBER, 0, false)).toBe(
      "December is no longer marked completed.",
    );
  });

  it("confirms what happened", () => {
    expect(monthCompletedMessage(DECEMBER, 3)).toBe(
      "December completed · 3 expenses moved to January",
    );
    expect(monthCompletedMessage(DECEMBER, 0)).toBe("December completed");
    expect(monthReopenedMessage("December", 1)).toBe(
      "December reopened · 1 expense moved back",
    );
    expect(monthReopenedMessage("December", 0)).toBe("December reopened");
  });

  it("summarizes what a completion carried", () => {
    expect(carriedSummary("January", 3, "$412.10")).toBe(
      "3 unpaid expenses ($412.10) moved to January.",
    );
    expect(carriedSummary("January", 0, "$0.00")).toBe(
      "Nothing needed moving.",
    );
  });
});
