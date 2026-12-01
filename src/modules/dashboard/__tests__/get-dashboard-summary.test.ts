import { describe, expect, it } from "vitest";
import { getDashboardSummary } from "../application/get-dashboard-summary";

describe("getDashboardSummary", () => {
  it("returns an empty summary for the requested month and currency", async () => {
    const summary = await getDashboardSummary({
      month: "2026-12",
      currency: "EUR",
    });

    expect(summary).toMatchObject({
      month: "2026-12",
      currency: "EUR",
      spentMinor: 0,
      previousMonthSpentMinor: null,
      recurringBills: { paid: 0, total: 0 },
      recentExpenses: [],
      goals: [],
      spendingByCategory: [],
    });
  });
});
