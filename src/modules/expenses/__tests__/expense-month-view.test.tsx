import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markPaid, markUnpaid } from "../application/expense-actions";
import { chooseExpenseView } from "../application/expense-view-actions";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { ExpenseFilter } from "../domain/expense-month";
import type { ExpenseView } from "../domain/expense-view";
import { ExpenseMonthView } from "../ui/expense-month-view";
import { ToastProvider } from "@/shared/ui/toast";
import { buildExpense } from "./factories";

vi.mock("../application/expense-actions", () => ({
  addExpense: vi.fn(),
  editExpense: vi.fn(),
  removeExpense: vi.fn(),
  undoRemoveExpense: vi.fn(),
  markPaid: vi.fn(),
  markUnpaid: vi.fn(),
}));
vi.mock("../application/expense-view-actions", () => ({
  chooseExpenseView: vi.fn(),
}));

/**
 * A save that stays pending while a test inspects the in-between state. React batches
 * all pending async transitions, so each one is settled after the test.
 */
const pendingSaves: Array<() => void> = [];
function pendingSave<T>(settledWith: T): Promise<T> {
  return new Promise<T>((resolve) => {
    pendingSaves.push(() => resolve(settledWith));
  });
}
afterEach(async () => {
  await act(async () => {
    pendingSaves.splice(0).forEach((settle) => settle());
  });
});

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
  view = "comfortable",
}: {
  data?: ExpenseMonth;
  filter?: ExpenseFilter;
  today?: string;
  currentMonth?: string;
  view?: ExpenseView;
} = {}) {
  return render(
    <ToastProvider>
      <ExpenseMonthView
        data={data}
        suggestions={[]}
        view={view}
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

  describe("compact view", () => {
    beforeEach(() => {
      vi.mocked(markPaid).mockReset();
      vi.mocked(markUnpaid).mockReset();
      vi.mocked(chooseExpenseView).mockReset();
    });

    function compactNames(section: string) {
      return within(screen.getByRole("list", { name: section }))
        .getAllByRole("listitem")
        .map((item) =>
          item
            .querySelector("span.truncate")
            ?.textContent?.replace(/^.*: /, ""),
        );
    }

    it("splits the month into Still due and Paid, each in the month's own order", () => {
      renderMonth({ view: "compact" });

      expect(compactNames("Still due")).toEqual(["Electricity", "Car loan"]);
      // Own order, not date order: Rent was added before Groceries.
      expect(compactNames("Paid")).toEqual(["Rent", "Groceries"]);
      expect(
        screen.getByRole("heading", { name: "Still due · 2" }),
      ).toBeInTheDocument();
    });

    it("shows each row's paid tick, short amount and due date", () => {
      renderMonth({ view: "compact" });

      expect(screen.getByRole("checkbox", { name: "Rent paid" })).toBeChecked();
      expect(
        screen.getByRole("checkbox", { name: "Electricity paid" }),
      ).not.toBeChecked();
      const rent = screen
        .getByRole("checkbox", { name: "Rent paid" })
        .closest("li")!;
      expect(rent).toHaveTextContent("Dec 1$1,450");
      expect(rent).not.toHaveTextContent("Overdue");
      expect(rent).not.toHaveTextContent("$1,450.00");
      const electricity = screen
        .getByRole("checkbox", { name: "Electricity paid" })
        .closest("li")!;
      expect(electricity).toHaveTextContent("Overdue · Dec 12");
      expect(electricity).toHaveTextContent("$96.40");
    });

    it("ticks an expense paid at once, moving it to Paid in its own place", async () => {
      vi.mocked(markPaid).mockReturnValue(pendingSave({ ok: true as const }));
      renderMonth({ view: "compact" });

      await userEvent.click(
        screen.getByRole("checkbox", { name: "Electricity paid" }),
      );

      expect(markPaid).toHaveBeenCalledWith(DECEMBER.expenses[2]!.id);
      expect(compactNames("Still due")).toEqual(["Car loan"]);
      expect(compactNames("Paid")).toEqual([
        "Rent",
        "Groceries",
        "Electricity",
      ]);
      expect(
        screen.getByRole("checkbox", { name: "Electricity paid" }),
      ).toBeChecked();
      expect(screen.getByText("Dec 12")).toBeInTheDocument();
    });

    it("unticks a paid expense to move it back to Still due", async () => {
      vi.mocked(markUnpaid).mockReturnValue(pendingSave({ ok: true as const }));
      renderMonth({ view: "compact" });

      await userEvent.click(
        screen.getByRole("checkbox", { name: "Rent paid" }),
      );

      expect(markUnpaid).toHaveBeenCalledWith(DECEMBER.expenses[0]!.id);
      expect(compactNames("Still due")).toEqual([
        "Rent",
        "Electricity",
        "Car loan",
      ]);
      // Its date has passed, so as an unpaid bill it now reads as overdue.
      expect(
        screen.getByRole("checkbox", { name: "Rent paid" }).closest("li"),
      ).toHaveTextContent("Overdue · Dec 1");
    });

    it("moves back and explains when saving fails", async () => {
      vi.mocked(markPaid).mockResolvedValue({
        ok: false,
        formError: "This expense no longer exists. It may have been deleted.",
      });
      renderMonth({ view: "compact" });

      await userEvent.click(
        screen.getByRole("checkbox", { name: "Electricity paid" }),
      );

      expect(await screen.findByText(/no longer exists/)).toBeInTheDocument();
      await waitFor(() =>
        expect(compactNames("Still due")).toEqual(["Electricity", "Car loan"]),
      );
    });

    it("says so when a section is empty", () => {
      renderMonth({
        view: "compact",
        data: { ...DECEMBER, expenses: DECEMBER.expenses.slice(0, 2) },
      });

      expect(screen.getByText("All paid.")).toBeInTheDocument();
      expect(compactNames("Paid")).toEqual(["Rent", "Groceries"]);
    });

    it("has no Paid section when the filter shows only unpaid expenses", async () => {
      vi.mocked(markPaid).mockReturnValue(pendingSave({ ok: true as const }));
      renderMonth({ view: "compact", filter: "unpaid" });

      expect(
        screen.queryByRole("heading", { name: /^Paid/ }),
      ).not.toBeInTheDocument();

      await userEvent.click(
        screen.getByRole("checkbox", { name: "Electricity paid" }),
      );

      expect(compactNames("Still due")).toEqual(["Car loan"]);
    });

    it("opens an expense from its row", async () => {
      renderMonth({ view: "compact" });

      expect(
        screen.getByRole("button", { name: /^Edit .*Rent/ }),
      ).toBeInTheDocument();
    });
  });

  describe("view toggle", () => {
    it("shows which view is on and remembers a new choice", async () => {
      vi.mocked(chooseExpenseView).mockReturnValue(pendingSave(undefined));
      renderMonth();

      const toggle = screen.getByRole("group", { name: "View" });
      expect(
        within(toggle).getByRole("button", { name: "Comfortable" }),
      ).toHaveAttribute("aria-pressed", "true");

      await userEvent.click(
        within(toggle).getByRole("button", { name: "Compact" }),
      );

      expect(
        within(toggle).getByRole("button", { name: "Compact" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(chooseExpenseView).toHaveBeenCalledWith("compact");
    });
  });
});
