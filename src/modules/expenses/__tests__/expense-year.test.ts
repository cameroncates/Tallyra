import { describe, expect, it } from "vitest";
import {
  buildYearMonth,
  isPlannedExpense,
  isSpentAhead,
  monthsOfYear,
  plannedBillsForMonth,
  summarizeYear,
  yearMonthStatus,
} from "../domain/expense-year";
import type { RecurringExpense } from "../domain/recurring-expense";
import { buildExpense } from "./factories";

const RENT: RecurringExpense = {
  id: "bill-rent",
  name: "Rent",
  category: "housing",
  amountMinor: 145000,
  dayOfMonth: 31,
  startsIn: "2026-03",
  endsIn: null,
  note: null,
};
const GYM: RecurringExpense = {
  ...RENT,
  id: "bill-gym",
  name: "Gym",
  category: "fitness",
  amountMinor: 4500,
  dayOfMonth: 28,
  endsIn: "2026-11",
};

describe("monthsOfYear", () => {
  it("lists January to December", () => {
    const months = monthsOfYear(2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-01");
    expect(months[11]).toBe("2026-12");
  });
});

describe("yearMonthStatus", () => {
  it("places a month before, at or after the current one", () => {
    expect(yearMonthStatus("2026-11", "2026-12")).toBe("past");
    expect(yearMonthStatus("2026-12", "2026-12")).toBe("current");
    expect(yearMonthStatus("2027-01", "2026-12")).toBe("upcoming");
    expect(yearMonthStatus("2025-12", "2026-01")).toBe("past");
  });
});

describe("plannedBillsForMonth", () => {
  const nothingYet = () => false;

  it("plans each active bill, unpaid and due on its day", () => {
    const planned = plannedBillsForMonth([RENT, GYM], "2027-02", nothingYet);

    expect(planned).toEqual([
      expect.objectContaining({
        id: "planned:bill-rent:2027-02",
        name: "Rent",
        amountMinor: 145000,
        date: "2027-02-28",
        paidOn: null,
        recurringExpenseId: "bill-rent",
      }),
    ]);
    expect(isPlannedExpense(planned[0]!)).toBe(true);
  });

  it("leaves out bills not running that month", () => {
    expect(plannedBillsForMonth([RENT], "2026-02", nothingYet)).toEqual([]);
  });

  it("leaves out a bill whose month already exists, even if it was deleted", () => {
    expect(
      plannedBillsForMonth(
        [RENT],
        "2027-01",
        (billId, month) => billId === "bill-rent" && month === "2027-01",
      ),
    ).toEqual([]);
  });
});

describe("isSpentAhead", () => {
  it("counts one-offs and bills paid early, never an unpaid bill", () => {
    expect(isSpentAhead({ recurringExpenseId: null, paidOn: null })).toBe(true);
    expect(
      isSpentAhead({ recurringExpenseId: "bill-rent", paidOn: "2026-12-30" }),
    ).toBe(true);
    expect(
      isSpentAhead({ recurringExpenseId: "bill-rent", paidOn: null }),
    ).toBe(false);
  });
});

describe("summarizeYear", () => {
  const months = [
    buildYearMonth("2026-10", "past", [
      buildExpense({
        amountMinor: 145000,
        category: "housing",
        recurringExpenseId: "bill-rent",
      }),
      buildExpense({
        amountMinor: 6000,
        category: "internet",
        recurringExpenseId: "bill-net",
        paidOn: null,
      }),
      buildExpense({ amountMinor: 20000, category: "groceries" }),
    ]),
    buildYearMonth("2026-11", "current", [
      buildExpense({
        amountMinor: 145000,
        category: "housing",
        recurringExpenseId: "bill-rent",
        paidOn: null,
      }),
      buildExpense({ amountMinor: 3000, category: "dining" }),
    ]),
    buildYearMonth("2026-12", "upcoming", [
      buildExpense({
        id: "planned:bill-rent:2026-12",
        amountMinor: 145000,
        category: "housing",
        recurringExpenseId: "bill-rent",
        paidOn: null,
      }),
    ]),
  ];

  it("totals the months so far, leaving upcoming plans out", () => {
    const summary = summarizeYear(months);

    expect(summary).toMatchObject({
      monthCount: 2,
      totalMinor: 319000,
      unpaidMinor: 151000,
      unpaidCount: 2,
      paidMinor: 168000,
      monthlyAverageMinor: 159500,
      billsMinor: 296000,
      everydayMinor: 23000,
    });
  });

  it("always adds up: paid + unpaid and bills + everyday both equal the total", () => {
    const summary = summarizeYear(months);
    expect(summary.paidMinor + summary.unpaidMinor).toBe(summary.totalMinor);
    expect(summary.billsMinor + summary.everydayMinor).toBe(summary.totalMinor);
    expect(
      summary.topCategories.reduce((sum, row) => sum + row.totalMinor, 0),
    ).toBe(summary.totalMinor);
  });

  it("ranks categories, combining everything past the top few", () => {
    expect(summarizeYear(months, 2).topCategories).toEqual([
      { category: "housing", totalMinor: 290000 },
      { category: "groceries", totalMinor: 20000 },
      { category: null, totalMinor: 9000 },
    ]);
  });

  it("averages from the first month with expenses, not from January", () => {
    const withEmptyStart = [
      buildYearMonth("2026-08", "past", []),
      buildYearMonth("2026-09", "past", []),
      ...months,
    ];
    expect(summarizeYear(withEmptyStart).monthlyAverageMinor).toBe(159500);
    expect(summarizeYear(withEmptyStart).monthCount).toBe(4);
  });

  it("counts an empty month after spending started in the average", () => {
    const withGap = [
      months[0]!,
      buildYearMonth("2026-11", "past", []),
      buildYearMonth("2026-12", "current", []),
    ];
    // $1,710.00 over October to December.
    expect(summarizeYear(withGap).monthlyAverageMinor).toBe(57000);
  });

  it("counts what's spent ahead in an upcoming month, but not its unpaid bills", () => {
    const withSpentAhead = [
      ...months.slice(0, 2),
      buildYearMonth("2026-12", "upcoming", [
        ...months[2]!.expenses,
        // A bill month that exists because the month was opened, still unpaid.
        buildExpense({
          amountMinor: 6000,
          category: "internet",
          recurringExpenseId: "bill-net",
          paidOn: null,
        }),
        buildExpense({
          amountMinor: 4000,
          category: "subscriptions",
          recurringExpenseId: "bill-music",
          paidOn: "2026-11-20",
        }),
        buildExpense({ amountMinor: 12000, category: "gifts", paidOn: null }),
      ]),
    ];
    const summary = summarizeYear(withSpentAhead);

    expect(summary).toMatchObject({
      monthCount: 3,
      totalMinor: 335000,
      unpaidMinor: 163000,
      unpaidCount: 3,
      // $3,350.00 over October to December.
      monthlyAverageMinor: 111667,
      billsMinor: 300000,
      everydayMinor: 35000,
    });
  });

  it("stops counting at the last month with anything spent ahead", () => {
    const withEmptyFuture = [
      ...months.slice(0, 2),
      buildYearMonth("2026-12", "upcoming", []),
    ];
    expect(summarizeYear(withEmptyFuture).monthCount).toBe(2);
    expect(summarizeYear(withEmptyFuture).monthlyAverageMinor).toBe(159500);
  });

  it("is empty when nothing has been spent yet", () => {
    expect(summarizeYear([months[2]!])).toMatchObject({
      monthCount: 0,
      totalMinor: 0,
      monthlyAverageMinor: 0,
      topCategories: [],
    });
  });
});
