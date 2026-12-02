import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { ExpenseFilter } from "../domain/expense-month";
import { ExpenseMonthView } from "../ui/expense-month-view";
import { ToastProvider } from "@/shared/ui/toast";
import { buildExpense } from "./factories";

vi.mock("../application/expense-actions", () => ({
  addExpense: vi.fn(),
  editExpense: vi.fn(),
  removeExpense: vi.fn(),
  undoRemoveExpense: vi.fn(),
  markPaid: vi.fn(),
}));

const DECEMBER: ExpenseMonth = {
  month: "2026-12",
  currency: "USD",
  expenses: [
    buildExpense({
      name: "Rent",
      category: "housing",
      amountMinor: 145000,
      date: "2026-12-01",
      paidOn: "2026-12-01",
      recurringExpenseId: "bill-rent",
    }),
    buildExpense({
      name: "Groceries",
      amountMinor: 21235,
      date: "2026-12-01",
      paidOn: "2026-12-01",
    }),
    buildExpense({
      name: "Electricity",
      category: "utilities",
      amountMinor: 9640,
      date: "2026-12-12",
      paidOn: null,
      recurringExpenseId: "bill-electricity",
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

function renderMonth({
  data = DECEMBER,
  filter = "all",
  today = "2026-12-13",
  currentMonth = "2026-12",
}: {
  data?: ExpenseMonth;
  filter?: ExpenseFilter;
  today?: string;
  currentMonth?: string;
} = {}) {
  return render(
    <ToastProvider>
      <ExpenseMonthView
        data={data}
        suggestions={[]}
        filter={filter}
        today={today}
        currentMonth={currentMonth}
        locale="en-US"
      />
    </ToastProvider>,
  );
}

function groupNames(title: string): string[] {
  const heading = screen.getByRole("heading", { name: title });
  const group = heading.closest("section");
  if (!group) {
    throw new Error(`No section for "${title}"`);
  }
  return within(group)
    .getAllByRole("listitem")
    .map((item) => item.querySelector("span.truncate")?.textContent ?? "");
}

describe("ExpenseMonthView", () => {
  it("shows the month's total, what's still due and recurring progress", () => {
    renderMonth();

    const summary = screen.getByRole("region", { name: "Month summary" });
    expect(summary).toHaveTextContent("Spent this month$2,143.75");
    expect(summary).toHaveTextContent("Still due$481.40");
    expect(summary).toHaveTextContent("Recurring bills paid1 of 3");
    expect(
      within(summary).getByRole("progressbar", {
        name: "Recurring bills paid",
      }),
    ).toHaveAttribute("aria-valuenow", "33");
  });

  it("lists unpaid bills soonest first, then paid expenses", () => {
    renderMonth();

    expect(groupNames("Still due")).toEqual(["Electricity", "Car loan"]);
    expect(groupNames("Paid")).toEqual(["Groceries", "Rent"]);
  });

  it("shows due dates, flags overdue bills and marks recurring payments", () => {
    renderMonth();

    expect(screen.getByText("Overdue · Dec 12")).toBeInTheDocument();
    expect(screen.getByText("Due Dec 15")).toBeInTheDocument();
    expect(screen.getByText("Recurring · Dec 1")).toBeInTheDocument();
  });

  it("names each row's category for screen readers", () => {
    renderMonth();

    const rent = screen.getByText("Rent").closest("li");
    expect(rent).toHaveTextContent("Rent & housing,");
  });

  it("links to the neighbouring months, keeping the filter", () => {
    renderMonth({ filter: "unpaid" });

    expect(
      screen.getByRole("link", { name: "Previous month, November 2026" }),
    ).toHaveAttribute("href", "/expenses?month=2026-11&filter=unpaid");
    expect(
      screen.getByRole("link", { name: "Next month, January 2027" }),
    ).toHaveAttribute("href", "/expenses?month=2027-01&filter=unpaid");
  });

  it("offers a way back only when viewing another month", () => {
    const { unmount } = renderMonth();
    expect(
      screen.queryByRole("link", { name: "Back to this month" }),
    ).not.toBeInTheDocument();
    unmount();

    renderMonth({ data: { ...DECEMBER, month: "2026-10", expenses: [] } });
    expect(
      screen.getByRole("link", { name: "Back to this month" }),
    ).toHaveAttribute("href", "/expenses?month=2026-12");
  });

  it("marks the active filter and counts unpaid expenses", () => {
    renderMonth({ filter: "unpaid" });

    const filters = screen.getByRole("navigation", { name: "Filter expenses" });
    expect(
      within(filters).getByRole("link", { name: "Unpaid · 2" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(filters).getByRole("link", { name: "All" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("shows only what the filter keeps, while the summary still covers the whole month", () => {
    renderMonth({ filter: "unpaid" });

    expect(groupNames("Still due")).toEqual(["Electricity", "Car loan"]);
    expect(
      screen.queryByRole("heading", { name: "Paid" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Month summary" }),
    ).toHaveTextContent("$2,143.75");
  });

  it("explains an empty filter result", () => {
    renderMonth({
      data: { ...DECEMBER, expenses: DECEMBER.expenses.slice(0, 2) },
      filter: "unpaid",
    });

    expect(
      screen.getByText("Nothing left to pay this month."),
    ).toBeInTheDocument();
  });

  it("shows an empty state for a month without expenses", () => {
    renderMonth({ data: { ...DECEMBER, expenses: [] } });

    expect(
      screen.getByRole("heading", { name: "No expenses in December" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Month summary" }),
    ).not.toBeInTheDocument();
  });

  it("names a past month in the summary", () => {
    renderMonth({ currentMonth: "2027-01" });

    expect(
      screen.getByRole("region", { name: "Month summary" }),
    ).toHaveTextContent("Spent in December 2026");
  });

  it("formats amounts in the person's currency", () => {
    renderMonth({ data: { ...DECEMBER, currency: "EUR" } });

    expect(screen.getByText("€1,450.00")).toBeInTheDocument();
  });
});
