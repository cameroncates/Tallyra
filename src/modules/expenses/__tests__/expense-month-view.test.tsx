import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markPaid, markUnpaid } from "../application/expense-actions";
import { chooseExpenseView } from "../application/expense-view-actions";
import type { MonthCompletionSummary } from "../application/get-month-completion";
import {
  lendingMonth,
  type LendingMonth,
} from "@/modules/lending/domain/lending-month";
import type { CompletionPreview } from "../domain/month-completion";
import {
  completeMonth,
  reopenMonth,
} from "../application/month-completion-actions";
import type { ExpenseMonth } from "../application/get-expense-month";
import type { ExpenseFilter } from "../domain/expense-month";
import type { ExpenseView } from "../domain/expense-view";
import { ExpenseMonthView } from "../ui/expense-month-view";
import { ToastProvider } from "@/shared/ui/toast";
import { buildIncome } from "@/modules/income/__tests__/factories";
import {
  incomeMonth,
  type IncomeMonth,
} from "@/modules/income/domain/income-month";
import {
  buildLoan,
  buildRepayment,
} from "@/modules/lending/__tests__/factories";
import { buildExpense } from "./factories";

vi.mock("../application/expense-actions", () => ({
  addExpense: vi.fn(),
  editExpense: vi.fn(),
  removeExpense: vi.fn(),
  undoRemoveExpense: vi.fn(),
  markPaid: vi.fn(),
  markUnpaid: vi.fn(),
}));
vi.mock("@/modules/lending/application/loan-actions", () => ({
  addLoan: vi.fn(),
  editLoan: vi.fn(),
  removeLoan: vi.fn(),
  undoRemoveLoan: vi.fn(),
  logRepayment: vi.fn(),
  undoRepayment: vi.fn(),
  writeOff: vi.fn(),
  undoWriteOffLoan: vi.fn(),
}));
vi.mock("@/modules/income/application/income-actions", () => ({
  addIncome: vi.fn(),
  editIncome: vi.fn(),
  removeIncome: vi.fn(),
  undoRemoveIncome: vi.fn(),
  markReceived: vi.fn(),
  markNotReceived: vi.fn(),
}));
vi.mock("../application/expense-view-actions", () => ({
  chooseExpenseView: vi.fn(),
}));
vi.mock("../application/month-completion-actions", () => ({
  completeMonth: vi.fn(),
  reopenMonth: vi.fn(),
}));
const routerPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush }),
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
  lastCompletedMonth = null,
  completion = null,
  lastCompletion = null,
  missedMonthPreview = null,
  lending = lendingMonth([], "2026-12", "2026-12-13"),
  income = incomeMonth([]),
  view = "comfortable",
}: {
  data?: ExpenseMonth;
  filter?: ExpenseFilter;
  today?: string;
  /** The calendar month. */
  currentMonth?: string;
  lastCompletedMonth?: string | null;
  completion?: MonthCompletionSummary | null;
  lastCompletion?: MonthCompletionSummary | null;
  missedMonthPreview?: CompletionPreview | null;
  lending?: LendingMonth;
  income?: IncomeMonth;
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
        progress={{ calendarMonth: currentMonth, lastCompletedMonth }}
        completion={completion}
        lastCompletion={lastCompletion}
        missedMonthPreview={missedMonthPreview}
        lending={lending}
        loanPeople={[]}
        income={income}
        incomeSuggestions={[]}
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
  it("leads with what's been paid, out of the month's bills", () => {
    renderMonth();

    const spending = screen.getByRole("region", { name: "Spending" });
    expect(spending).toHaveTextContent(
      "Paid this month$1,662.35of $2,143.75 this month",
    );
    expect(spending).toHaveTextContent("$481.40 still due");
    expect(spending).toHaveTextContent("Recurring bills 1 of 3");
    expect(
      within(spending).getByRole("progressbar", {
        name: "Paid of the month's bills",
      }),
    ).toHaveAttribute("aria-valuenow", "78");
    // Without income there's nothing to weigh the bills against.
    expect(
      screen.queryByRole("region", { name: "This month's balance" }),
    ).not.toBeInTheDocument();
  });

  it("says when everything's paid", () => {
    renderMonth({
      data: {
        ...DECEMBER,
        expenses: DECEMBER.expenses.map((expense) => ({
          ...expense,
          paidOn: expense.paidOn ?? expense.date,
        })),
      },
    });

    expect(screen.getByRole("region", { name: "Spending" })).toHaveTextContent(
      "Everything's paid",
    );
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

  it("heads each group with its count, total and column labels", () => {
    renderMonth();

    const due = screen
      .getByRole("heading", { name: "Still due" })
      .closest("section")!;
    expect(due).toHaveTextContent("Still due2 expenses$481.40");
    expect(due).toHaveTextContent("ExpenseDue dateStatusAmount");
    const paid = screen
      .getByRole("heading", { name: "Paid" })
      .closest("section")!;
    expect(paid).toHaveTextContent("Paid2 expenses$1,662.35");
  });

  it("gives each row a status for the wider layout", () => {
    renderMonth({
      data: {
        ...DECEMBER,
        expenses: [
          ...DECEMBER.expenses,
          buildExpense({
            name: "Water",
            date: "2026-12-02",
            paidOn: "2026-12-06",
          }),
          buildExpense({
            name: "Phone plan",
            date: "2026-12-20",
            paidOn: "2026-12-10",
          }),
          buildExpense({ name: "Haircut", date: "2026-12-13", paidOn: null }),
        ],
      },
    });

    const row = (name: string) => screen.getByText(name).closest("li");
    expect(row("Electricity")).toHaveTextContent("Dec 12Overdue");
    expect(row("Car loan")).toHaveTextContent("Dec 15Due in 2 days");
    expect(row("Haircut")).toHaveTextContent("Due today");
    expect(row("Rent")).toHaveTextContent("Rent & housing·RecurringDec 1Paid$");
    expect(row("Water")).toHaveTextContent("Paid late · Dec 6");
    expect(row("Phone plan")).toHaveTextContent("Dec 20Paid Dec 10");
    expect(
      screen.getByRole("button", { name: "Mark Rent unpaid" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mark Car loan paid" }),
    ).toBeInTheDocument();
    // The phone line says it too.
    expect(screen.getByText("Dec 2 · Paid late Dec 6")).toBeInTheDocument();
    expect(screen.getByText("Dec 20 · Paid Dec 10")).toBeInTheDocument();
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
    ).toHaveTextContent("of $2,143.75 this month");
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

  describe("lending", () => {
    const LENDING = lendingMonth(
      [
        buildLoan({
          person: "Mother",
          amountMinor: 1300000,
          lentOn: "2026-12-03",
          repayments: [
            buildRepayment({ amountMinor: 500000, paidOn: "2026-12-10" }),
          ],
        }),
      ],
      "2026-12",
      "2026-12-13",
    );

    it("leaves loans to the Lent card, never counting them as spending", () => {
      renderMonth({ lending: LENDING });

      const summary = screen.getByRole("region", { name: "Month summary" });
      expect(summary).toHaveTextContent("of $2,143.75 this month");
      expect(summary).not.toHaveTextContent("Lent");
      expect(screen.getByRole("region", { name: "Lent" })).toHaveTextContent(
        "$8,000.00 owed to you",
      );
    });

    it("shows the Lent card after the expenses, with its own filter", () => {
      renderMonth({ lending: LENDING });

      expect(screen.getByRole("region", { name: "Lent" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Lent · 1" })).toHaveAttribute(
        "href",
        "/expenses?month=2026-12&filter=lent",
      );
    });

    it("puts Lent before Paid: paid expenses need nothing more", () => {
      renderMonth({ lending: LENDING });

      const order = screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
        .filter((title) => ["Still due", "Lent", "Paid"].includes(title ?? ""));
      expect(order).toEqual(["Still due", "Lent", "Paid"]);
    });

    it("puts loans still owed under Still due in the compact view", () => {
      renderMonth({ lending: LENDING, view: "compact" });

      const dueColumn = screen
        .getByRole("list", { name: "Still due" })
        .closest("section")?.parentElement;
      expect(
        within(dueColumn!).getByRole("list", { name: "Lent" }),
      ).toBeInTheDocument();
    });

    it("shows a slim Lent list in the compact view", () => {
      renderMonth({ lending: LENDING, view: "compact" });

      expect(screen.getByRole("list", { name: "Lent" })).toBeInTheDocument();
      // The comfortable card's column labels aren't part of the compact list.
      expect(screen.queryByText("Paid back")).not.toBeInTheDocument();
    });

    it("shows only the Lent card under the Lent filter", () => {
      renderMonth({ lending: LENDING, filter: "lent" });

      expect(screen.getByRole("region", { name: "Lent" })).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: "Still due" }),
      ).not.toBeInTheDocument();
    });

    it("hides the Lent filter in a month with no lending", () => {
      renderMonth();

      expect(
        screen.queryByRole("link", { name: /^Lent/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Lent" }),
      ).not.toBeInTheDocument();
    });

    it("treats a month with only loans as a month with something in it", () => {
      renderMonth({ data: { ...DECEMBER, expenses: [] }, lending: LENDING });

      expect(screen.queryByText(/No expenses in/)).not.toBeInTheDocument();
      expect(screen.queryByText("Nothing here yet.")).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Lent" })).toBeInTheDocument();
    });
  });

  describe("entries for the same thing", () => {
    // Three payments to Father already made, a fourth still due, and a doctor's visit
    // filed under another category.
    const FATHER_MONTH: ExpenseMonth = {
      ...DECEMBER,
      expenses: [
        buildExpense({
          name: "Father",
          category: "family",
          amountMinor: 20_055_000,
          date: "2026-12-02",
          paidOn: "2026-12-02",
          recurringExpenseId: "bill-father",
        }),
        buildExpense({
          name: "Rent",
          category: "housing",
          amountMinor: 145_000,
          date: "2026-12-05",
          paidOn: "2026-12-05",
        }),
        buildExpense({
          name: "father ",
          category: "family",
          amountMinor: 20_000_000,
          date: "2026-12-23",
          paidOn: "2026-12-23",
        }),
        buildExpense({
          name: "Father",
          category: "family",
          amountMinor: 30_000_000,
          date: "2026-12-23",
          paidOn: "2026-12-23",
        }),
        buildExpense({
          name: "Father",
          category: "family",
          amountMinor: 5_000_000,
          date: "2026-12-28",
          paidOn: null,
        }),
        buildExpense({
          name: "Father",
          category: "health",
          amountMinor: 80_000,
          date: "2026-12-10",
          paidOn: "2026-12-10",
        }),
      ],
    };

    function sectionOf(title: string) {
      return screen.getByRole("heading", { name: title }).closest("section")!;
    }

    it("folds them into one row with their total, where the first one was", () => {
      renderMonth({ data: FATHER_MONTH, today: "2026-12-23" });

      const paid = sectionOf("Paid");
      // The card still counts every expense.
      expect(paid).toHaveTextContent("Paid5 expenses");
      const group = within(paid).getByText("Family support · 3 payments");
      const row = group.closest("summary")!;
      expect(row).toHaveTextContent("Father");
      expect(row).toHaveTextContent("Dec 2 – 23");
      expect(row).toHaveTextContent("All paid");
      expect(row).toHaveTextContent("$700,550.00");
      expect(groupNames("Paid")[0]).toBe("Father");
    });

    it("opens onto each entry, which keeps its own Mark unpaid", async () => {
      renderMonth({ data: FATHER_MONTH, today: "2026-12-23" });
      const row = within(sectionOf("Paid"))
        .getByText("Family support · 3 payments")
        .closest("summary")!;

      await userEvent.click(row);

      expect(row.closest("details")).toHaveAttribute("open");
      const entries = within(
        screen.getByRole("list", { name: "Father, 3 payments" }),
      ).getAllByRole("listitem");
      expect(entries.map((entry) => entry.textContent)).toEqual([
        expect.stringMatching(/Recurring.*Dec 2.*\$200,550\.00/),
        // Same day, so by name: "Father" before "father ".
        expect.stringMatching(/One-time.*Dec 23.*\$300,000\.00/),
        expect.stringMatching(/One-time.*Dec 23.*\$200,000\.00/),
      ]);
      entries.forEach((entry) =>
        expect(
          within(entry).getByRole("button", { name: /Mark .* unpaid/ }),
        ).toBeInTheDocument(),
      );
    });

    it("keeps an unpaid one under Still due, and another category apart", () => {
      renderMonth({ data: FATHER_MONTH, today: "2026-12-23" });

      expect(groupNames("Still due")).toEqual(["Father"]);
      expect(within(sectionOf("Paid")).getByText("Health")).toBeInTheDocument();
    });

    it("shows a slim row with a count in the compact view, totalled as rows are ticked", async () => {
      vi.mocked(markPaid).mockReturnValue(pendingSave({ ok: true as const }));
      renderMonth({ data: FATHER_MONTH, today: "2026-12-23", view: "compact" });

      const paidList = screen.getByRole("list", { name: "Paid" });
      const group = within(paidList).getByText("×3").closest("summary")!;
      expect(group).toHaveTextContent("Father×3");
      expect(group).toHaveTextContent("$700,550");
      expect(
        screen.getByRole("checkbox", { name: "Father, Dec 2, paid" }),
      ).toBeChecked();

      await userEvent.click(
        within(screen.getByRole("list", { name: "Still due" })).getByRole(
          "checkbox",
          { name: "Father paid" },
        ),
      );

      // The fourth payment joins the group at once, and the total follows.
      expect(
        within(paidList).getByText("×4").closest("summary"),
      ).toHaveTextContent("$750,550");
      expect(
        screen.getByRole("checkbox", { name: "Father, Dec 28, paid" }),
      ).toBeChecked();
      expect(screen.getByText("All paid.")).toBeInTheDocument();
    });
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
    ).toHaveTextContent("Paid in December 2026");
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
  describe("completing the month", () => {
    beforeEach(() => {
      vi.mocked(completeMonth).mockReset();
      vi.mocked(reopenMonth).mockReset();
      routerPush.mockReset();
    });

    const DECEMBER_WITH_ONE_OFFS: ExpenseMonth = {
      ...DECEMBER,
      expenses: [
        ...DECEMBER.expenses,
        buildExpense({
          name: "Plumber",
          category: "home",
          amountMinor: 18000,
          date: "2026-12-18",
          paidOn: null,
        }),
      ],
    };

    const DECEMBER_COMPLETION: MonthCompletionSummary = {
      completedOn: "2026-12-28",
      carriedCount: 1,
      carriedAmountMinor: 18000,
      returnableCount: 1,
      carriedIncomeCount: 0,
      returnableIncomeCount: 0,
    };

    async function openMonthOptions() {
      await userEvent.click(
        screen.getByRole("button", { name: "Month options" }),
      );
      return screen.getByRole("dialog", { name: "December 2026" });
    }

    it("explains what completing the month will do", async () => {
      renderMonth({ data: DECEMBER_WITH_ONE_OFFS });

      const menu = await openMonthOptions();

      expect(
        within(menu).getByRole("button", { name: /^Complete December/ }),
      ).toHaveTextContent(
        "Move 1 unpaid expense ($180.00) to January. 2 unpaid bills stay in December. January becomes your current month.",
      );
    });

    it("completes the month, opens the next one and offers Undo", async () => {
      vi.mocked(completeMonth).mockResolvedValue({
        ok: true,
        carriedCount: 1,
        carriedIncomeCount: 0,
        nextMonth: "2027-01",
      });
      vi.mocked(reopenMonth).mockResolvedValue({
        ok: true,
        returnedCount: 1,
        returnedIncomeCount: 0,
      });
      renderMonth({ data: DECEMBER_WITH_ONE_OFFS });

      const menu = await openMonthOptions();
      await userEvent.click(
        within(menu).getByRole("button", { name: /^Complete December/ }),
      );

      expect(completeMonth).toHaveBeenCalledWith("2026-12");
      expect(routerPush).toHaveBeenCalledWith("/expenses?month=2027-01");
      expect(
        await screen.findByText(
          "December completed · 1 expense moved to January",
        ),
      ).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Undo" }));

      expect(reopenMonth).toHaveBeenCalledWith("2026-12");
      await waitFor(() =>
        expect(routerPush).toHaveBeenLastCalledWith("/expenses?month=2026-12"),
      );
      expect(
        await screen.findByText("December reopened · 1 expense moved back"),
      ).toBeInTheDocument();
    });

    describe("with income still expected", () => {
      const BONUS = buildIncome({
        id: "bonus",
        name: "Bonus",
        amountMinor: 50000,
        date: "2026-12-30",
        receivedOn: null,
      });
      // A recurring income's missed month stays put, like a bill's.
      const SALARY = buildIncome({
        id: "salary",
        name: "Salary",
        date: "2026-12-01",
        receivedOn: null,
        recurringIncomeId: "salary-source",
      });

      it("counts one-off income among what completing moves", async () => {
        renderMonth({
          data: DECEMBER_WITH_ONE_OFFS,
          income: incomeMonth([BONUS, SALARY]),
        });

        const menu = await openMonthOptions();

        expect(
          within(menu).getByRole("button", { name: /^Complete December/ }),
        ).toHaveTextContent(
          "Move 1 unpaid expense ($180.00) and 1 expected income to January.",
        );
      });

      it("says what moved once it's done", async () => {
        vi.mocked(completeMonth).mockResolvedValue({
          ok: true,
          carriedCount: 1,
          carriedIncomeCount: 1,
          nextMonth: "2027-01",
        });
        renderMonth({
          data: DECEMBER_WITH_ONE_OFFS,
          income: incomeMonth([BONUS]),
        });

        const menu = await openMonthOptions();
        await userEvent.click(
          within(menu).getByRole("button", { name: /^Complete December/ }),
        );

        expect(
          await screen.findByText(
            "December completed · 1 expense and 1 income moved to January",
          ),
        ).toBeInTheDocument();
      });

      it("offers a missed month that only has income to move", async () => {
        renderMonth({
          data: { ...DECEMBER, month: "2027-01", expenses: [] },
          currentMonth: "2027-01",
          missedMonthPreview: {
            carriedCount: 0,
            carriedAmountMinor: 0,
            unpaidBillCount: 0,
            carriedIncomeCount: 1,
          },
        });

        await userEvent.click(
          screen.getByRole("button", { name: "Month options" }),
        );

        expect(
          within(
            screen.getByRole("dialog", { name: "January 2027" }),
          ).getByRole("button", { name: /^Complete December/ }),
        ).toHaveTextContent("Move 1 expected income to January.");
      });

      it("tags income carried over from the month before", () => {
        renderMonth({
          income: incomeMonth([
            { ...BONUS, date: "2026-12-30", month: "2027-01" },
          ]),
        });

        expect(
          screen.getByRole("region", { name: "Income" }),
        ).toHaveTextContent("BonusFrom Dec");
      });
    });

    it("explains when completing fails", async () => {
      vi.mocked(completeMonth).mockResolvedValue({
        ok: false,
        formError:
          "This month can't be completed right now. Refresh and try again.",
      });
      renderMonth();

      const menu = await openMonthOptions();
      await userEvent.click(
        within(menu).getByRole("button", { name: /^Complete December/ }),
      );

      expect(await screen.findByText(/can't be completed/)).toBeInTheDocument();
      expect(routerPush).not.toHaveBeenCalled();
    });

    it("in the next month, offers reopening and waits to complete it", async () => {
      renderMonth({
        data: { ...DECEMBER, month: "2027-01", expenses: [] },
        lastCompletedMonth: "2026-12",
        lastCompletion: DECEMBER_COMPLETION,
      });

      await userEvent.click(
        screen.getByRole("button", { name: "Month options" }),
      );
      const menu = screen.getByRole("dialog", { name: "January 2027" });

      expect(
        within(menu).getByRole("button", { name: /^Reopen December/ }),
      ).toHaveTextContent(
        "Bring back the 1 unpaid expense moved to January. December becomes your current month again.",
      );
      expect(
        within(menu).getByRole("button", { name: /^Complete January/ }),
      ).toBeDisabled();
      expect(within(menu).getByText("Available from January 1.")).toBeVisible();
    });

    it("in a new month, offers completing the month that was missed", async () => {
      vi.mocked(completeMonth).mockResolvedValue({
        ok: true,
        carriedCount: 2,
        carriedIncomeCount: 0,
        nextMonth: "2027-01",
      });
      renderMonth({
        data: { ...DECEMBER, month: "2027-01", expenses: [] },
        today: "2027-01-03",
        currentMonth: "2027-01",
        missedMonthPreview: {
          carriedCount: 2,
          carriedAmountMinor: 33710,
          unpaidBillCount: 1,
          carriedIncomeCount: 0,
        },
      });

      await userEvent.click(
        screen.getByRole("button", { name: "Month options" }),
      );
      const menu = screen.getByRole("dialog", { name: "January 2027" });
      const completeDecember = within(menu).getByRole("button", {
        name: /^Complete December/,
      });

      expect(completeDecember).toHaveTextContent(
        "Move 2 unpaid expenses ($337.10) to January. 1 unpaid bill stays in December.",
      );
      expect(completeDecember).not.toHaveTextContent("current month");
      expect(
        within(menu).getByRole("button", { name: /^Complete January/ }),
      ).toBeEnabled();

      await userEvent.click(completeDecember);

      expect(completeMonth).toHaveBeenCalledWith("2026-12");
      expect(routerPush).toHaveBeenCalledWith("/expenses?month=2027-01");
      expect(
        await screen.findByText(
          "December completed · 2 expenses moved to January",
        ),
      ).toBeInTheDocument();
    });

    it("doesn't offer a missed month with nothing to move", async () => {
      renderMonth({
        data: { ...DECEMBER, month: "2027-01", expenses: [] },
        currentMonth: "2027-01",
        missedMonthPreview: {
          carriedCount: 0,
          carriedAmountMinor: 0,
          unpaidBillCount: 2,
          carriedIncomeCount: 0,
        },
      });

      await userEvent.click(
        screen.getByRole("button", { name: "Month options" }),
      );
      const menu = screen.getByRole("dialog", { name: "January 2027" });

      expect(
        within(menu).queryByRole("button", { name: /^Complete December/ }),
      ).not.toBeInTheDocument();
    });

    it("marks a completed month and says what moved", () => {
      renderMonth({
        lastCompletedMonth: "2026-12",
        completion: DECEMBER_COMPLETION,
        lastCompletion: DECEMBER_COMPLETION,
      });

      expect(screen.getByText("Completed")).toBeInTheDocument();
      expect(
        screen.getByText("1 unpaid expense ($180.00) moved to January."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Go to January" }),
      ).toHaveAttribute("href", "/expenses?month=2027-01");
    });

    it("offers no month options for other months", () => {
      renderMonth({ data: { ...DECEMBER, month: "2026-10" } });

      expect(
        screen.queryByRole("button", { name: "Month options" }),
      ).not.toBeInTheDocument();
    });

    it("shows an expense carried over with its own due date, overdue and tagged", () => {
      const carried = buildExpense({
        name: "Plumber",
        date: "2026-12-18",
        month: "2027-01",
        paidOn: null,
      });
      const january = { ...DECEMBER, month: "2027-01", expenses: [carried] };
      const inJanuary = {
        today: "2027-01-05",
        currentMonth: "2027-01",
        lastCompletedMonth: "2026-12",
      };

      const { unmount } = renderMonth({ data: january, ...inJanuary });
      const row = screen.getByText("Plumber").closest("li");
      expect(row).toHaveTextContent("From Dec");
      expect(row).toHaveTextContent("Dec 18");
      expect(row).toHaveTextContent("Overdue");
      unmount();

      renderMonth({ data: january, view: "compact", ...inJanuary });
      expect(
        screen.getByRole("checkbox", { name: "Plumber paid" }).closest("li"),
      ).toHaveTextContent("From Dec");
    });
  });
});

describe("income and the Add menu", () => {
  const SALARY = buildIncome({
    id: "salary",
    name: "Salary",
    amountMinor: 300000,
    date: "2026-12-01",
    receivedOn: "2026-12-01",
    recurringIncomeId: "salary-source",
  });
  const FREELANCE = buildIncome({
    id: "freelance",
    name: "Freelance project",
    amountMinor: 50000,
    date: "2026-12-20",
    receivedOn: null,
  });
  const INCOME = incomeMonth([FREELANCE, SALARY]);

  /** The inline "Add"; the floating one for phones has the same name. */
  function addButton() {
    const [inline] = screen.getAllByRole("button", { name: "Add" });
    if (!inline) {
      throw new Error("No Add button");
    }
    return inline;
  }

  it("asks what's being added, each choice saying what it's for", async () => {
    renderMonth();

    await userEvent.click(addButton());
    const menu = screen.getByRole("dialog", { name: "Add to December" });

    expect(
      within(menu)
        .getAllByRole("button")
        .map((choice) => choice.textContent),
    ).toEqual([
      "ExpenseMoney you spent, or a bill to pay.",
      "Money lentMoney you'll get back. Not counted as spent.",
      "IncomeSalary or other money coming in.",
    ]);
    expect(
      within(menu).getByRole("button", { name: /^Expense/ }),
    ).toHaveFocus();
  });

  it.each([
    ["Expense", "New expense"],
    ["Money lent", "New loan"],
    ["Income", "New income"],
  ])("opens the %s choice in its own sheet", async (choice, sheet) => {
    renderMonth();

    await userEvent.click(addButton());
    await userEvent.click(
      screen.getByRole("button", { name: new RegExp(`^${choice}`) }),
    );

    expect(screen.getByRole("dialog", { name: sheet })).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Add to December" }),
    ).not.toBeInTheDocument();
  });

  it("gives income and the month's balance cards of their own", () => {
    renderMonth({ income: INCOME });

    const income = screen.getByRole("region", { name: "Income so far" });
    expect(income).toHaveTextContent("$3,000.00received of $3,500.00");
    expect(income).toHaveTextContent("$500.00 still to come");
    expect(
      within(income).getByRole("progressbar", { name: "Income received" }),
    ).toHaveAttribute("aria-valuenow", "86");

    // All the month's income, expected too, against all its bills.
    const balance = screen.getByRole("region", {
      name: "This month's balance",
    });
    expect(balance).toHaveTextContent("This month$1,356.25to spare");
    expect(balance).toHaveTextContent("Income$3,500.00");
    expect(balance).toHaveTextContent("Bills−$2,143.75");
  });

  it("says how short the month is when its bills come to more", () => {
    renderMonth({
      income: incomeMonth([FREELANCE, { ...SALARY, amountMinor: 100000 }]),
    });

    expect(
      screen.getByRole("region", { name: "This month's balance" }),
    ).toHaveTextContent("$643.75short");
  });

  it("titles a past month's balance with its name", () => {
    renderMonth({ income: INCOME, currentMonth: "2027-01" });

    expect(
      screen.getByRole("region", { name: "December 2026's balance" }),
    ).toHaveTextContent("December 2026$1,356.25to spare");
  });

  it("lists the month's income with what came in so far", () => {
    renderMonth({ income: INCOME });

    const card = screen.getByRole("region", { name: "Income" });
    expect(card).toHaveTextContent("2 entries");
    expect(card).toHaveTextContent("$3,000.00 of $3,500.00 received");
    const [salary, freelance] = within(card).getAllByRole("listitem");
    expect(salary).toHaveTextContent("Salary");
    expect(salary).toHaveTextContent("Received");
    expect(
      within(salary!).getByRole("button", { name: "Mark Salary not received" }),
    ).toBeInTheDocument();
    expect(freelance).toHaveTextContent("Expected in 7 days");
    expect(
      within(freelance!).getByRole("button", {
        name: "Mark Freelance project received",
      }),
    ).toBeInTheDocument();
  });

  it("keeps income out of filtered lists, since it isn't an expense", () => {
    renderMonth({ income: INCOME, filter: "unpaid" });

    expect(
      screen.queryByRole("region", { name: "Income" }),
    ).not.toBeInTheDocument();
  });

  it("isn't an empty month when it only has income", () => {
    renderMonth({
      data: { ...DECEMBER, expenses: [] },
      income: INCOME,
    });

    expect(screen.getByRole("region", { name: "Income" })).toBeInTheDocument();
    expect(screen.queryByText("Nothing here yet.")).not.toBeInTheDocument();
  });

  it("puts expected income under Still due and received income under Paid in compact view", () => {
    renderMonth({ income: INCOME, view: "compact" });

    expect(
      within(screen.getByRole("list", { name: "Income, expected" })).getByText(
        "Freelance project",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("list", { name: "Income, received" })).getByText(
        "Salary",
      ),
    ).toBeInTheDocument();
  });
});
