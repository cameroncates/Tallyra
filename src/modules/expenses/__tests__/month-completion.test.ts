import { describe, expect, it } from "vitest";
import { buildIncome } from "@/modules/income/__tests__/factories";
import {
  canCompleteMonth,
  canReopenMonth,
  carriedOverDate,
  currentWorkingMonth,
  isCarriedOnCompletion,
  missedMonth,
  monthActions,
  hasCarry,
  previewCompletion,
} from "../domain/month-completion";
import { buildExpense } from "./factories";

describe("currentWorkingMonth", () => {
  it.each([
    ["2026-12", null, "2026-12"],
    ["2026-12", "2026-11", "2026-12"],
    ["2026-12", "2026-12", "2027-01"],
    ["2027-01", "2026-12", "2027-01"],
    ["2027-03", "2026-12", "2027-03"],
  ])(
    "calendar %s, last completed %s → working in %s",
    (calendarMonth, lastCompletedMonth, expected) => {
      expect(currentWorkingMonth(calendarMonth, lastCompletedMonth)).toBe(
        expected,
      );
    },
  );
});

describe("canCompleteMonth", () => {
  it("allows completing the working month once it has started", () => {
    expect(
      canCompleteMonth("2026-12", {
        calendarMonth: "2026-12",
        lastCompletedMonth: null,
      }),
    ).toBe(true);
  });

  it("never runs ahead of the calendar", () => {
    expect(
      canCompleteMonth("2027-01", {
        calendarMonth: "2026-12",
        lastCompletedMonth: "2026-12",
      }),
    ).toBe(false);
  });

  it("also allows the missed month, but no older one", () => {
    const progress = { calendarMonth: "2027-01", lastCompletedMonth: null };
    expect(canCompleteMonth("2026-12", progress)).toBe(true);
    expect(canCompleteMonth("2026-11", progress)).toBe(false);
  });

  it("refuses a missed month once it's completed, and months ahead", () => {
    const progress = {
      calendarMonth: "2027-01",
      lastCompletedMonth: "2026-12",
    };
    expect(canCompleteMonth("2026-12", progress)).toBe(false);
    expect(canCompleteMonth("2027-02", progress)).toBe(false);
  });
});

describe("missedMonth", () => {
  it.each([
    ["2027-01", null, "2026-12"],
    ["2027-01", "2026-11", "2026-12"],
    ["2027-01", "2026-12", null],
    ["2026-12", "2026-12", null],
  ])(
    "calendar %s, last completed %s → missed %s",
    (calendarMonth, lastCompletedMonth, expected) => {
      expect(missedMonth({ calendarMonth, lastCompletedMonth })).toBe(expected);
    },
  );
});

describe("canReopenMonth", () => {
  it("reopens the last completed month while it would be the working month again", () => {
    expect(
      canReopenMonth("2026-12", {
        calendarMonth: "2026-12",
        lastCompletedMonth: "2026-12",
      }),
    ).toBe(true);
    expect(
      canReopenMonth("2026-12", {
        calendarMonth: "2027-01",
        lastCompletedMonth: "2026-12",
      }),
    ).toBe(true);
  });

  it("can't reopen once the calendar has moved further on", () => {
    expect(
      canReopenMonth("2026-12", {
        calendarMonth: "2027-02",
        lastCompletedMonth: "2026-12",
      }),
    ).toBe(false);
  });

  it("only reopens the last completed month", () => {
    expect(
      canReopenMonth("2026-11", {
        calendarMonth: "2026-12",
        lastCompletedMonth: "2026-12",
      }),
    ).toBe(false);
  });
});

describe("monthActions", () => {
  it("offers completing the working month", () => {
    expect(
      monthActions("2026-12", {
        calendarMonth: "2026-12",
        lastCompletedMonth: null,
      }),
    ).toEqual([
      {
        kind: "complete",
        month: "2026-12",
        available: true,
        changesCurrentMonth: true,
      },
    ]);
  });

  it("after completing, offers reopening it and a not-yet completion of the next month", () => {
    expect(
      monthActions("2027-01", {
        calendarMonth: "2026-12",
        lastCompletedMonth: "2026-12",
      }),
    ).toEqual([
      { kind: "reopen", month: "2026-12", changesCurrentMonth: true },
      {
        kind: "complete",
        month: "2027-01",
        available: false,
        changesCurrentMonth: true,
      },
    ]);
  });

  it("offers reopening from the completed month itself", () => {
    expect(
      monthActions("2026-12", {
        calendarMonth: "2026-12",
        lastCompletedMonth: "2026-12",
      }),
    ).toEqual([
      { kind: "reopen", month: "2026-12", changesCurrentMonth: true },
    ]);
  });

  it("offers completing a missed month that has unpaid expenses, from it and from the working month", () => {
    const progress = { calendarMonth: "2027-01", lastCompletedMonth: null };
    const completeDecember = {
      kind: "complete",
      month: "2026-12",
      available: true,
      changesCurrentMonth: false,
    };

    expect(
      monthActions("2027-01", progress, { missedMonthHasCarry: true }),
    ).toEqual([
      completeDecember,
      {
        kind: "complete",
        month: "2027-01",
        available: true,
        changesCurrentMonth: true,
      },
    ]);
    expect(
      monthActions("2026-12", progress, { missedMonthHasCarry: true }),
    ).toEqual([completeDecember]);
    expect(monthActions("2026-12", progress)).toEqual([]);
  });

  it("after completing a missed month, offers reopening it without changing the current month", () => {
    expect(
      monthActions("2027-01", {
        calendarMonth: "2027-01",
        lastCompletedMonth: "2026-12",
      })[0],
    ).toEqual({ kind: "reopen", month: "2026-12", changesCurrentMonth: false });
  });

  it("offers nothing for other months", () => {
    const progress = { calendarMonth: "2026-12", lastCompletedMonth: null };
    expect(monthActions("2026-11", progress)).toEqual([]);
    expect(monthActions("2027-01", progress)).toEqual([]);
  });
});

describe("carrying expenses over", () => {
  const plumber = buildExpense({
    name: "Plumber",
    amountMinor: 18000,
    date: "2026-12-18",
    paidOn: null,
  });
  const car = buildExpense({
    name: "Car service",
    amountMinor: 15710,
    date: "2026-12-27",
    paidOn: null,
  });
  const electricity = buildExpense({
    name: "Electricity",
    date: "2026-12-12",
    paidOn: null,
    recurringExpenseId: "bill-electricity",
  });
  const groceries = buildExpense({ paidOn: "2026-12-06" });

  it("carries only unpaid one-off expenses", () => {
    expect(isCarriedOnCompletion(plumber)).toBe(true);
    expect(isCarriedOnCompletion(electricity)).toBe(false);
    expect(isCarriedOnCompletion(groceries)).toBe(false);
  });

  it("previews what moves and which bills stay", () => {
    expect(previewCompletion([plumber, car, electricity, groceries])).toEqual({
      carriedCount: 2,
      carriedAmountMinor: 33710,
      unpaidBillCount: 1,
      carriedIncomeCount: 0,
    });
  });

  it("moves one-off income still expected, never a recurring income's month", () => {
    const preview = previewCompletion(
      [],
      [
        buildIncome({ receivedOn: null }),
        buildIncome({ receivedOn: "2026-12-01" }),
        buildIncome({ receivedOn: null, recurringIncomeId: "salary" }),
      ],
    );

    expect(preview.carriedIncomeCount).toBe(1);
    expect(hasCarry(preview)).toBe(true);
    expect(hasCarry(previewCompletion([electricity]))).toBe(false);
  });

  it.each([
    ["2026-12-18", "2027-01-18"],
    ["2027-01-31", "2027-02-28"],
    ["2028-01-31", "2028-02-29"],
  ])("moves %s to %s", (date, expected) => {
    expect(carriedOverDate(date)).toBe(expected);
  });
});
