import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DashboardView } from "../ui/dashboard-view";
import { describeDaysLeft } from "../ui/goals-overview";
import {
  makeCountdownGoalPreview,
  makeDashboardSummary,
  makeExpensePreview,
  makeSavingsGoalPreview,
} from "./factories";

function renderDashboard(summary = makeDashboardSummary()) {
  return render(<DashboardView summary={summary} locale="en-US" />);
}

function section(name: string) {
  return screen.getByRole("region", { name });
}

describe("DashboardView with no data", () => {
  it("shows the month being summarized", () => {
    renderDashboard();

    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });

  it("shows zero totals with helpful hints instead of fake numbers", () => {
    renderDashboard();
    const summary = section("Monthly summary");

    expect(within(summary).getByText("$0.00")).toBeInTheDocument();
    expect(within(summary).getByText("Nothing logged yet")).toBeInTheDocument();
    expect(
      within(summary).getByText("No recurring bills yet"),
    ).toBeInTheDocument();
    expect(
      within(summary).getByText("No savings goals yet"),
    ).toBeInTheDocument();
  });

  it("shows an empty message in every section", () => {
    renderDashboard();

    expect(
      within(section("This month")).getByText(
        "No expenses logged this month yet.",
      ),
    ).toBeInTheDocument();
    expect(
      within(section("Goals")).getByText(/No goals yet/),
    ).toBeInTheDocument();
    expect(
      within(section("Where it went")).getByText(/spending by category/i),
    ).toBeInTheDocument();
  });

  it("links to the full expenses and goals pages", () => {
    renderDashboard();

    expect(screen.getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/expenses",
    );
    expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/goals",
    );
  });
});

describe("DashboardView with data", () => {
  it("compares spending with the previous month", () => {
    renderDashboard(
      makeDashboardSummary({
        spentMinor: 232964,
        previousMonthSpentMinor: 241210,
      }),
    );

    expect(screen.getByText("$2,329.64")).toBeInTheDocument();
    expect(screen.getByText("3.4% less than November")).toBeInTheDocument();
  });

  it("flags spending more than the previous month", () => {
    renderDashboard(
      makeDashboardSummary({
        spentMinor: 15000,
        previousMonthSpentMinor: 10000,
      }),
    );

    expect(screen.getByText("50% more than November")).toBeInTheDocument();
  });

  it("shows recurring bill progress", () => {
    renderDashboard(
      makeDashboardSummary({ recurringBills: { paid: 3, total: 6 } }),
    );

    expect(
      screen.getByRole("progressbar", { name: "Recurring bills paid" }),
    ).toHaveAttribute("aria-valuenow", "50");
  });

  it("lists this month's expenses with their status", () => {
    renderDashboard(
      makeDashboardSummary({
        recentExpenses: [
          makeExpensePreview(),
          makeExpensePreview({
            id: "expense-electricity",
            title: "Electricity",
            categoryName: "Utilities",
            date: "2026-12-12",
            amountMinor: 9640,
            isPaid: false,
          }),
        ],
      }),
    );
    const rows = within(section("This month")).getAllByRole("listitem");

    expect(rows).toHaveLength(2);
    expect(
      within(rows[0]!).getByText("Housing · Recurring · Dec 1"),
    ).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Paid")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Unpaid")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("$96.40")).toBeInTheDocument();
  });

  it("shows savings progress and countdowns for goals", () => {
    renderDashboard(
      makeDashboardSummary({
        savedTowardGoalsMinor: 1260000,
        savingsGoalCount: 1,
        goals: [makeSavingsGoalPreview(), makeCountdownGoalPreview()],
      }),
    );
    const goals = section("Goals");

    expect(
      within(goals).getByRole("progressbar", { name: "New car progress" }),
    ).toHaveAttribute("aria-valuenow", "42");
    expect(within(goals).getByText("395 days left")).toBeInTheDocument();
    expect(within(goals).getByText("Save $1,339/mo")).toBeInTheDocument();
    expect(within(goals).getByText("Trip to Japan")).toBeInTheDocument();
    expect(within(goals).getByText("104")).toBeInTheDocument();
    expect(screen.getByText("Across 1 savings goal")).toBeInTheDocument();
  });

  it("lists categories from largest to smallest", () => {
    renderDashboard(
      makeDashboardSummary({
        spendingByCategory: [
          { categoryName: "Groceries", amountMinor: 21235 },
          { categoryName: "Housing", amountMinor: 145000 },
        ],
      }),
    );
    const rows = within(section("Where it went")).getAllByRole("listitem");

    expect(rows.map((row) => row.textContent)).toEqual([
      "Housing$1,450.00",
      "Groceries$212.35",
    ]);
  });
});

describe("describeDaysLeft", () => {
  it.each([
    [395, "395 days left"],
    [1, "1 day left"],
    [0, "Today"],
    [-3, "Target date passed"],
  ])("describes %i days", (days, expected) => {
    expect(describeDaysLeft(days)).toBe(expected);
  });
});
