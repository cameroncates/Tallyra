import { describe, expect, it } from "vitest";
import {
  defaultExpenseDate,
  filterExpenses,
  groupExpenses,
  expenseStatus,
  isOverdue,
  isPastDue,
  parseExpenseFilter,
  showsPaidExpenses,
  summarizeExpenses,
} from "../domain/expense-month";
import {
  expensesHref,
  expensesYearHref,
  parseYearParam,
} from "../domain/routes";
import { buildExpense } from "./factories";

const RENT = buildExpense({
  id: "rent",
  name: "Rent",
  category: "housing",
  amountMinor: 145000,
  date: "2026-12-01",
  paidOn: "2026-12-01",
  recurringExpenseId: "bill-rent",
});
const ELECTRICITY = buildExpense({
  id: "electricity",
  name: "Electricity",
  category: "utilities",
  amountMinor: 9640,
  date: "2026-12-12",
  paidOn: null,
  recurringExpenseId: "bill-electricity",
});
const CAR_LOAN = buildExpense({
  id: "car-loan",
  name: "Car loan",
  category: "loans",
  amountMinor: 38500,
  date: "2026-12-15",
  paidOn: null,
  recurringExpenseId: "bill-car",
});
const GROCERIES = buildExpense({
  id: "groceries",
  name: "Groceries",
  amountMinor: 21235,
  date: "2026-12-01",
  paidOn: "2026-12-01",
});
const DECEMBER = [CAR_LOAN, GROCERIES, ELECTRICITY, RENT];

describe("summarizeExpenses", () => {
  it("adds up the month, and paid plus due always equals the total", () => {
    const summary = summarizeExpenses(DECEMBER);

    expect(summary).toEqual({
      totalMinor: 214375,
      paidMinor: 166235,
      dueMinor: 48140,
      unpaidCount: 2,
      recurringCount: 3,
      recurringPaidCount: 1,
    });
    expect(summary.paidMinor + summary.dueMinor).toBe(summary.totalMinor);
  });

  it("summarizes an empty month as zeros", () => {
    expect(summarizeExpenses([])).toEqual({
      totalMinor: 0,
      paidMinor: 0,
      dueMinor: 0,
      unpaidCount: 0,
      recurringCount: 0,
      recurringPaidCount: 0,
    });
  });
});

describe("parseExpenseFilter", () => {
  it.each(["all", "unpaid", "recurring"] as const)("accepts %s", (filter) => {
    expect(parseExpenseFilter(filter)).toBe(filter);
  });

  it.each(["paid", "", undefined, ["unpaid"]])(
    "falls back to all for %j",
    (value) => {
      expect(parseExpenseFilter(value)).toBe("all");
    },
  );
});

describe("filterExpenses", () => {
  it("keeps everything for all", () => {
    expect(filterExpenses(DECEMBER, "all")).toHaveLength(4);
  });

  it("keeps only unpaid expenses", () => {
    expect(filterExpenses(DECEMBER, "unpaid")).toEqual([CAR_LOAN, ELECTRICITY]);
  });

  it("keeps only recurring bills", () => {
    expect(filterExpenses(DECEMBER, "recurring")).toEqual([
      CAR_LOAN,
      ELECTRICITY,
      RENT,
    ]);
  });
});

describe("groupExpenses", () => {
  it("puts unpaid soonest-first and paid in date order, with names breaking ties", () => {
    expect(groupExpenses(DECEMBER)).toEqual({
      due: [ELECTRICITY, CAR_LOAN],
      paid: [GROCERIES, RENT],
    });
  });
});

describe("isOverdue", () => {
  it("is true only for unpaid expenses past their date", () => {
    expect(isOverdue(ELECTRICITY, "2026-12-13")).toBe(true);
    expect(isOverdue(ELECTRICITY, "2026-12-12")).toBe(false);
    expect(isOverdue(RENT, "2026-12-31")).toBe(false);
  });
});

describe("isPastDue", () => {
  it("is true once the date has passed, paid or not", () => {
    expect(isPastDue(RENT, "2026-12-02")).toBe(true);
    expect(isPastDue(ELECTRICITY, "2026-12-13")).toBe(true);
    expect(isPastDue(ELECTRICITY, "2026-12-12")).toBe(false);
  });
});

describe("showsPaidExpenses", () => {
  it.each([
    ["all", true],
    ["recurring", true],
    ["unpaid", false],
  ] as const)("is %j → %j", (filter, expected) => {
    expect(showsPaidExpenses(filter)).toBe(expected);
  });
});

describe("expensesHref", () => {
  it("leaves out the default filter", () => {
    expect(expensesHref({ month: "2026-12" })).toBe("/expenses?month=2026-12");
  });

  it("includes any other filter", () => {
    expect(expensesHref({ month: "2026-11", filter: "unpaid" })).toBe(
      "/expenses?month=2026-11&filter=unpaid",
    );
  });
});

describe("defaultExpenseDate", () => {
  it("is today when viewing the current month", () => {
    expect(defaultExpenseDate("2026-12", "2026-12-13")).toBe("2026-12-13");
  });

  it("is the first of the month when viewing another month", () => {
    expect(defaultExpenseDate("2026-10", "2026-12-13")).toBe("2026-10-01");
  });
});

describe("year view routes", () => {
  it("links to a year, remembering the month it was opened from", () => {
    expect(expensesYearHref({ year: 2026, from: "2026-10" })).toBe(
      "/expenses/year?year=2026&from=2026-10",
    );
    expect(expensesYearHref({ year: 2027 })).toBe("/expenses/year?year=2027");
  });

  it.each([
    ["2026", 2026],
    ["1900", 1900],
    ["26", null],
    ["20266", null],
    ["1800", null],
    ["abc", null],
    [undefined, null],
  ])("reads the year %j as %j", (value, expected) => {
    expect(parseYearParam(value)).toBe(expected);
  });
});

describe("expenseStatus", () => {
  const today = "2026-12-04";

  it("is overdue once an unpaid expense's date has passed", () => {
    expect(
      expenseStatus(buildExpense({ date: "2026-12-02", paidOn: null }), today),
    ).toEqual({ kind: "overdue" });
  });

  it("counts the days left until an unpaid expense is due", () => {
    expect(
      expenseStatus(buildExpense({ date: "2026-12-18", paidOn: null }), today),
    ).toEqual({ kind: "due", daysLeft: 14 });
    expect(
      expenseStatus(buildExpense({ date: today, paidOn: null }), today),
    ).toEqual({ kind: "due", daysLeft: 0 });
  });

  it("names the paid date of an early payment, but not of one on the due date", () => {
    expect(
      expenseStatus(
        buildExpense({ date: "2026-12-20", paidOn: "2026-12-04" }),
        today,
      ),
    ).toEqual({ kind: "paid", paidOn: "2026-12-04" });
    expect(
      expenseStatus(
        buildExpense({ date: "2026-12-01", paidOn: "2026-12-01" }),
        today,
      ),
    ).toEqual({ kind: "paid", paidOn: null });
  });

  it("tells a late payment apart", () => {
    expect(
      expenseStatus(
        buildExpense({ date: "2026-12-01", paidOn: "2026-12-04" }),
        today,
      ),
    ).toEqual({ kind: "paidLate", paidOn: "2026-12-04" });
  });
});
