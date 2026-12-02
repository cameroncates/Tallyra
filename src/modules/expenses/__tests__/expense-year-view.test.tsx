import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ExpenseYear } from "../application/get-expense-year";
import {
  buildYearMonth,
  monthsOfYear,
  summarizeYear,
  yearMonthStatus,
} from "../domain/expense-year";
import type { Expense } from "../domain/expense";
import { ExpenseYearView } from "../ui/year/expense-year-view";
import { buildExpense } from "./factories";

const EXPENSES_BY_MONTH: Record<string, Expense[]> = {
  "2026-10": [
    buildExpense({
      name: "Rent",
      category: "housing",
      amountMinor: 145000,
      date: "2026-10-01",
      paidOn: "2026-10-01",
      recurringExpenseId: "bill-rent",
    }),
    buildExpense({
      name: "Internet",
      category: "internet",
      amountMinor: 6000,
      date: "2026-10-20",
      paidOn: null,
      recurringExpenseId: "bill-net",
    }),
  ],
  "2026-11": [
    buildExpense({
      name: "Rent",
      category: "housing",
      amountMinor: 145000,
      date: "2026-11-01",
      paidOn: "2026-11-01",
      recurringExpenseId: "bill-rent",
    }),
    ...Array.from({ length: 9 }, (_, index) =>
      buildExpense({
        name: `Coffee ${index + 1}`,
        category: "dining",
        amountMinor: 500,
        date: "2026-11-10",
        paidOn: "2026-11-10",
      }),
    ),
  ],
  "2026-12": [
    buildExpense({
      name: "Electricity",
      category: "utilities",
      amountMinor: 9640,
      date: "2026-12-12",
      paidOn: null,
      recurringExpenseId: "bill-power",
    }),
    buildExpense({
      name: "Car loan",
      category: "loans",
      amountMinor: 38500,
      date: "2026-12-15",
      paidOn: null,
      recurringExpenseId: "bill-car",
    }),
  ],
};

function buildYear(year = 2026, currentMonth = "2026-12"): ExpenseYear {
  const months = monthsOfYear(year).map((month) =>
    buildYearMonth(
      month,
      yearMonthStatus(month, currentMonth),
      EXPENSES_BY_MONTH[month] ?? [],
    ),
  );
  return {
    year,
    currency: "USD",
    currentMonth,
    months,
    summary: summarizeYear(months),
  };
}

function renderYear(data = buildYear(), from: string | null = "2026-11") {
  return render(
    <ExpenseYearView
      data={data}
      today="2026-12-13"
      from={from}
      locale="en-US"
    />,
  );
}

function column(name: string) {
  return screen.getByRole("region", { name });
}

describe("ExpenseYearView", () => {
  it("shows all twelve months, opening at the current one", () => {
    renderYear();

    const board = screen.getByRole("region", { name: "2026, month by month" });
    expect(within(board).getAllByRole("region")).toHaveLength(12);
    expect(column("December 2026")).toHaveAttribute("data-current-month");
    expect(column("December 2026")).toHaveTextContent("This month");
    expect(column("December 2026")).toHaveTextContent("2 still due · $481.40");
  });

  it("flags bills left unpaid in a past month", () => {
    renderYear();

    const october = column("October 2026");
    expect(october).toHaveTextContent("1 unpaid · $60.00");
    expect(october).toHaveTextContent("Unpaid · Oct 20");
  });

  it("marks a month with nothing in it", () => {
    renderYear();

    expect(column("March 2026")).toHaveTextContent("Nothing yet");
  });

  it("shows the first rows of a long month and links to the rest", () => {
    renderYear();

    const november = column("November 2026");
    expect(within(november).getAllByRole("listitem")).toHaveLength(8);
    expect(
      within(november).getByRole("link", { name: "+ 2 more in November" }),
    ).toHaveAttribute("href", "/expenses?month=2026-11");
  });

  it("opens a month from its column", () => {
    renderYear();

    expect(
      within(column("October 2026")).getAllByRole("link")[0],
    ).toHaveAttribute("href", "/expenses?month=2026-10");
  });

  it("sums up the year so far", () => {
    renderYear();

    const summary = screen.getAllByRole("region", { name: "Year summary" })[0]!;
    // Oct $1,510.00 + Nov $1,495.00 + Dec $481.40
    expect(summary).toHaveTextContent("Spent so far in 2026$3,486.40");
    expect(summary).toHaveTextContent("Unpaid$541.40");
    expect(summary).toHaveTextContent("Unpaid bills3 bills");
    // ($1,510.00 + $1,495.00 + $481.40) / 3 months since spending started.
    expect(summary).toHaveTextContent("Monthly average$1,162.13");
    expect(summary).toHaveTextContent("Where it wentRent & housing$2,900.00");
  });

  it("plans upcoming months and says nothing's been spent in a future year", () => {
    const nextYear = buildYear(2027, "2026-12");
    nextYear.months[0] = buildYearMonth("2027-01", "upcoming", [
      buildExpense({
        id: "planned:bill-rent:2027-01",
        name: "Rent",
        category: "housing",
        amountMinor: 145000,
        date: "2027-01-01",
        paidOn: null,
        recurringExpenseId: "bill-rent",
      }),
    ]);
    renderYear(nextYear, null);

    expect(column("January 2027")).toHaveTextContent("Upcoming");
    expect(column("January 2027")).toHaveTextContent("Planned $1,450.00");
    expect(column("January 2027")).toHaveTextContent("1 bill scheduled");
    expect(screen.getByText(/Nothing spent in 2027 yet/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Jump to this month" }),
    ).not.toBeInTheDocument();
  });

  it("says nothing's been spent when the current year is still empty", () => {
    const empty = monthsOfYear(2026).map((month) =>
      buildYearMonth(month, yearMonthStatus(month, "2026-12"), []),
    );
    renderYear({
      year: 2026,
      currency: "USD",
      currentMonth: "2026-12",
      months: empty,
      summary: summarizeYear(empty),
    });

    expect(screen.getByText(/Nothing spent in 2026 yet/)).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Year summary" }),
    ).not.toBeInTheDocument();
  });

  it("switches years and closes back to the month it was opened from", () => {
    renderYear();

    expect(
      screen.getByRole("link", { name: "Previous year, 2025" }),
    ).toHaveAttribute("href", "/expenses/year?year=2025&from=2026-11");
    expect(
      screen.getByRole("link", { name: "Close, back to November 2026" }),
    ).toHaveAttribute("href", "/expenses?month=2026-11");
  });

  it("offers month chips that jump to each column on phones", () => {
    renderYear();

    const chips = screen.getByRole("navigation", { name: "Months" });
    expect(within(chips).getAllByRole("link")).toHaveLength(12);
    expect(within(chips).getByRole("link", { name: "Dec" })).toHaveAttribute(
      "aria-current",
      "date",
    );
    expect(within(chips).getByRole("link", { name: "Oct" })).toHaveAttribute(
      "href",
      "#month-2026-10",
    );
  });
});
