import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addExpense,
  editExpense,
  removeExpense,
  undoRemoveExpense,
} from "../application/expense-actions";
import type { Expense } from "../domain/expense";
import type { ExpenseSuggestion } from "../domain/expense-suggestions";
import {
  AddExpenseButton,
  EditExpenseButton,
  ExpenseEditorProvider,
} from "../ui/expense-editor";
import { ToastProvider } from "@/shared/ui/toast";
import { buildExpense } from "./factories";

vi.mock("../application/expense-actions", () => ({
  addExpense: vi.fn(),
  editExpense: vi.fn(),
  removeExpense: vi.fn(),
  undoRemoveExpense: vi.fn(),
  markPaid: vi.fn(),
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

const addExpenseMock = vi.mocked(addExpense);
const editExpenseMock = vi.mocked(editExpense);
const removeExpenseMock = vi.mocked(removeExpense);
const undoRemoveExpenseMock = vi.mocked(undoRemoveExpense);

const GROCERIES = buildExpense({
  id: "groceries",
  name: "Groceries",
  category: "groceries",
  amountMinor: 21235,
  date: "2026-12-01",
  paidOn: "2026-12-01",
  note: "Weekly shop",
});

const SUGGESTIONS: ExpenseSuggestion[] = [
  {
    name: "Electricity",
    category: "utilities",
    amountMinor: 9640,
    lastUsedOn: "2026-11-12",
  },
  {
    name: "Gym membership",
    category: "fitness",
    amountMinor: 4500,
    lastUsedOn: "2026-11-01",
  },
  {
    name: "Home electricity",
    category: "home",
    amountMinor: 3000,
    lastUsedOn: "2026-10-01",
  },
];

function renderEditor(expense: Expense = GROCERIES) {
  return render(
    <ToastProvider>
      <ExpenseEditorProvider
        currency="USD"
        locale="en-US"
        defaultDate="2026-12-13"
        today="2026-12-13"
        suggestions={SUGGESTIONS}
        loanPeople={["Mother"]}
      >
        <AddExpenseButton placement="inline" />
        <EditExpenseButton expense={expense}>{expense.name}</EditExpenseButton>
      </ExpenseEditorProvider>
    </ToastProvider>,
  );
}

async function openNewExpense() {
  await userEvent.click(screen.getByRole("button", { name: "Add expense" }));
  return screen.getByRole("dialog", { name: "New expense" });
}

describe("expense editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens an empty form for a new expense, focused on the name", async () => {
    renderEditor();

    const dialog = await openNewExpense();

    expect(within(dialog).getByLabelText("Name")).toHaveValue("");
    expect(within(dialog).getByLabelText("Name")).toHaveFocus();
    expect(
      within(dialog).getByRole("button", {
        name: "Due date Dec 13, 2026",
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("switch", { name: /Paid/ })).toBeChecked();
    expect(
      within(dialog).queryByRole("button", { name: "Delete" }),
    ).not.toBeInTheDocument();
  });

  it("switches a new entry to a loan, offering people lent to before", async () => {
    renderEditor();

    await userEvent.click(screen.getByRole("button", { name: "Add expense" }));
    await userEvent.click(screen.getByLabelText("Lent"));

    const sheet = screen.getByRole("dialog", { name: "New loan" });
    expect(sheet).toHaveTextContent(
      "Money you'll get back. It isn't counted as spent.",
    );
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Mother" }),
    );
    expect(within(sheet).getByLabelText("Lent to")).toHaveValue("Mother");
    expect(
      within(sheet).getByRole("button", { name: "Add loan" }),
    ).toBeInTheDocument();
  });

  it("checks every field in the browser before calling the server", async () => {
    renderEditor();
    const dialog = await openNewExpense();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add expense" }),
    );

    expect(
      await within(dialog).findByText("Give it a name."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Enter an amount.")).toBeInTheDocument();
    expect(within(dialog).getByText("Pick a category.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(addExpenseMock).not.toHaveBeenCalled();
  });

  it("sends what was typed and closes once it's saved", async () => {
    addExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    const dialog = await openNewExpense();

    await userEvent.type(within(dialog).getByLabelText("Name"), "Electricity");
    await userEvent.type(within(dialog).getByLabelText("Amount"), "96.40");
    await userEvent.click(
      within(dialog).getByRole("radio", { name: "Utilities" }),
    );
    await userEvent.click(within(dialog).getByRole("switch", { name: /Paid/ }));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add expense" }),
    );

    expect(addExpenseMock).toHaveBeenCalledWith({
      name: "Electricity",
      amount: "96.40",
      category: "utilities",
      date: "2026-12-13",
      isPaid: false,
      note: "",
      repeatMonthly: false,
    });
    expect(
      screen.queryByRole("dialog", { name: "New expense" }),
    ).not.toBeInTheDocument();
  });

  it("shows the server's errors when it refuses", async () => {
    addExpenseMock.mockResolvedValue({
      ok: false,
      fieldErrors: { amount: "That amount is too large." },
      formError: "Something needs fixing.",
    });
    renderEditor();
    const dialog = await openNewExpense();

    await userEvent.type(within(dialog).getByLabelText("Name"), "Rent");
    await userEvent.type(within(dialog).getByLabelText("Amount"), "1450");
    await userEvent.click(
      within(dialog).getByRole("radio", { name: "Rent & housing" }),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add expense" }),
    );

    expect(
      await within(dialog).findByText("That amount is too large."),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Something needs fixing."),
    ).toBeInTheDocument();
    expect(dialog).toBeVisible();
  });

  it("opens an expense with its values filled in and saves changes", async () => {
    editExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();

    await userEvent.click(
      screen.getByRole("button", { name: "Edit Groceries" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit expense" });

    expect(within(dialog).getByLabelText("Name")).toHaveValue("Groceries");
    expect(within(dialog).getByLabelText("Amount")).toHaveValue("212.35");
    expect(
      within(dialog).getByRole("radio", { name: "Groceries" }),
    ).toBeChecked();
    expect(within(dialog).getByLabelText("Note")).toHaveValue("Weekly shop");

    const amount = within(dialog).getByLabelText("Amount");
    await userEvent.clear(amount);
    await userEvent.type(amount, "250");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Save changes" }),
    );

    expect(editExpenseMock).toHaveBeenCalledWith(
      "groceries",
      expect.objectContaining({ name: "Groceries", amount: "250" }),
    );
  });

  it("deletes at once, without asking, and offers to undo", async () => {
    removeExpenseMock.mockResolvedValue({ ok: true, deletionId: "deletion-1" });
    undoRemoveExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    await userEvent.click(
      screen.getByRole("button", { name: "Edit Groceries" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit expense" });

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );

    expect(removeExpenseMock).toHaveBeenCalledWith("groceries", "thisMonth");
    expect(
      screen.queryByRole("dialog", { name: "Edit expense" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("“Groceries” deleted");

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undoRemoveExpenseMock).toHaveBeenCalledWith("deletion-1");
  });

  it("keeps the sheet open and explains when deleting fails", async () => {
    removeExpenseMock.mockResolvedValue({
      ok: false,
      formError: "This expense no longer exists. It may have been deleted.",
    });
    renderEditor();
    await userEvent.click(
      screen.getByRole("button", { name: "Edit Groceries" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit expense" });

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );

    expect(
      await within(dialog).findByText(/no longer exists/),
    ).toBeInTheDocument();
  });

  describe("monthly bills", () => {
    const RENT = buildExpense({
      id: "rent-december",
      name: "Rent",
      category: "housing",
      amountMinor: 145000,
      date: "2026-12-01",
      paidOn: null,
      recurringExpenseId: "bill-rent",
    });

    async function openRent() {
      renderEditor(RENT);
      await userEvent.click(screen.getByRole("button", { name: "Edit Rent" }));
      return screen.getByRole("dialog", { name: "Edit expense" });
    }

    it("makes a new expense a monthly bill, saying when it comes back", async () => {
      addExpenseMock.mockResolvedValue({ ok: true });
      renderEditor();
      const dialog = await openNewExpense();

      const repeat = within(dialog).getByRole("switch", {
        name: "Repeat monthly",
      });
      expect(repeat).not.toBeChecked();
      expect(repeat).toHaveAccessibleDescription(
        "Every month on the 13th, from December 2026.",
      );

      await userEvent.type(within(dialog).getByLabelText("Name"), "Internet");
      await userEvent.type(within(dialog).getByLabelText("Amount"), "60");
      await userEvent.click(
        within(dialog).getByRole("radio", { name: "Internet & phone" }),
      );
      await userEvent.click(repeat);
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Add expense" }),
      );

      expect(addExpenseMock).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Internet", repeatMonthly: true }),
      );
    });

    it("doesn't offer to repeat an expense that's being edited", async () => {
      renderEditor();
      await userEvent.click(
        screen.getByRole("button", { name: "Edit Groceries" }),
      );

      expect(
        screen.queryByRole("switch", { name: "Repeat monthly" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("group", { name: "Apply changes to" }),
      ).not.toBeInTheDocument();
    });

    it("changes this month only, unless told to change the bill too", async () => {
      editExpenseMock.mockResolvedValue({ ok: true });
      const dialog = await openRent();

      expect(
        within(dialog).getByText("Part of a monthly bill."),
      ).toBeInTheDocument();
      const thisMonth = within(dialog).getByRole("radio", {
        name: "This month only",
      });
      expect(thisMonth).toBeChecked();
      expect(
        within(dialog).getByText(
          "Only this month changes; the bill stays as it is.",
        ),
      ).toBeInTheDocument();

      await userEvent.click(
        within(dialog).getByRole("radio", { name: "This and future months" }),
      );
      expect(
        within(dialog).getByText(
          "Also updates the bill and its unpaid months after December 2026. Paid months stay as they are.",
        ),
      ).toBeInTheDocument();
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Save changes" }),
      );

      expect(editExpenseMock).toHaveBeenCalledWith(
        "rent-december",
        expect.objectContaining({ applyTo: "futureMonths" }),
      );
    });

    it("asks which months to delete, then deletes and offers to undo", async () => {
      removeExpenseMock.mockResolvedValue({
        ok: true,
        deletionId: "deletion-2",
      });
      const dialog = await openRent();

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Delete" }),
      );
      expect(removeExpenseMock).not.toHaveBeenCalled();
      const choice = screen.getByRole("dialog", {
        name: "Delete which months?",
      });
      expect(
        within(choice).getByRole("button", { name: /^Only this month/ }),
      ).toHaveFocus();
      expect(choice).toHaveTextContent(
        "Just December 2026. The bill continues.",
      );
      expect(choice).toHaveTextContent(
        "December 2026 and later unpaid months. Paid months stay.",
      );

      await userEvent.click(
        within(choice).getByRole("button", { name: /^This and future months/ }),
      );

      expect(removeExpenseMock).toHaveBeenCalledWith(
        "rent-december",
        "futureMonths",
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        "“Rent” deleted from December 2026 on",
      );
    });

    it("deletes only this month when that's the choice", async () => {
      removeExpenseMock.mockResolvedValue({
        ok: true,
        deletionId: "deletion-3",
      });
      const dialog = await openRent();

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Delete" }),
      );
      await userEvent.click(
        within(dialog).getByRole("button", { name: /^Only this month/ }),
      );

      expect(removeExpenseMock).toHaveBeenCalledWith(
        "rent-december",
        "thisMonth",
      );
      expect(screen.getByRole("status")).toHaveTextContent(
        "“Rent” deleted for December 2026",
      );
    });

    it("closes the choice with Escape, leaving the sheet open", async () => {
      const dialog = await openRent();
      const deleteButton = within(dialog).getByRole("button", {
        name: "Delete",
      });

      await userEvent.click(deleteButton);
      expect(deleteButton).toHaveAttribute("aria-expanded", "true");
      await userEvent.keyboard("{Escape}");

      expect(deleteButton).toHaveAttribute("aria-expanded", "false");
      expect(deleteButton).toHaveFocus();
      expect(
        screen.getByRole("dialog", { name: "Edit expense" }),
      ).toBeInTheDocument();
      expect(removeExpenseMock).not.toHaveBeenCalled();
    });
  });

  it("closes with Cancel without saving", async () => {
    renderEditor();
    const dialog = await openNewExpense();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );

    expect(
      screen.queryByRole("dialog", { name: "New expense" }),
    ).not.toBeInTheDocument();
    expect(addExpenseMock).not.toHaveBeenCalled();
  });

  it("groups the amount as it's typed", async () => {
    addExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    const dialog = await openNewExpense();
    const amount = within(dialog).getByLabelText("Amount");

    await userEvent.type(amount, "17000.5");

    expect(amount).toHaveValue("17,000.5");
  });

  it("doesn't open the calendar when the date's label is clicked", async () => {
    renderEditor();
    const dialog = await openNewExpense();

    await userEvent.click(within(dialog).getByText("Due date"));

    expect(
      within(dialog).getByRole("button", {
        name: "Due date Dec 13, 2026",
      }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("picks the date from the calendar", async () => {
    addExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    const dialog = await openNewExpense();

    const dateButton = within(dialog).getByRole("button", {
      name: "Due date Dec 13, 2026",
    });
    await userEvent.click(dateButton);
    expect(dateButton).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Tuesday, December 8, 2026" }),
    );

    expect(dateButton).toHaveAttribute("aria-expanded", "false");
    expect(dateButton).toHaveAccessibleName("Due date Dec 8, 2026");

    await userEvent.type(within(dialog).getByLabelText("Name"), "Lunch");
    await userEvent.type(within(dialog).getByLabelText("Amount"), "12");
    await userEvent.click(
      within(dialog).getByRole("radio", { name: "Dining out" }),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Add expense" }),
    );
    expect(addExpenseMock).toHaveBeenCalledWith(
      expect.objectContaining({ date: "2026-12-08", amount: "12" }),
    );
  });

  describe("name suggestions", () => {
    it("offers names used before as you type, best matches first", async () => {
      renderEditor();
      const dialog = await openNewExpense();
      const name = within(dialog).getByRole("combobox", { name: "Name" });

      await userEvent.type(name, "ele");

      expect(name).toHaveAttribute("aria-expanded", "true");
      const options = screen.getAllByRole("option");
      expect(options.map((option) => option.textContent)).toEqual([
        "Electricity$96.40",
        "Home electricity$30.00",
      ]);
      expect(name).toHaveAttribute("aria-activedescendant", options[0]?.id);
    });

    it("fills in the name, category and amount from the pick", async () => {
      addExpenseMock.mockResolvedValue({ ok: true });
      renderEditor();
      const dialog = await openNewExpense();
      const name = within(dialog).getByRole("combobox", { name: "Name" });

      await userEvent.type(name, "gym{Enter}");

      expect(name).toHaveValue("Gym membership");
      expect(name).toHaveFocus();
      expect(within(dialog).getByLabelText("Amount")).toHaveValue("45.00");
      expect(
        within(dialog).getByRole("radio", { name: "Gym & fitness" }),
      ).toBeChecked();

      await userEvent.click(
        within(dialog).getByRole("button", { name: "Add expense" }),
      );
      expect(addExpenseMock).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Gym membership",
          category: "fitness",
          amount: "45.00",
        }),
      );
    });

    it("picks with the arrow keys or a click", async () => {
      renderEditor();
      const dialog = await openNewExpense();
      const name = within(dialog).getByRole("combobox", { name: "Name" });

      await userEvent.type(name, "ele{ArrowDown}{Enter}");
      expect(name).toHaveValue("Home electricity");

      await userEvent.clear(name);
      await userEvent.type(name, "ele");
      await userEvent.click(
        screen.getByRole("option", { name: /^Electricity/ }),
      );
      expect(name).toHaveValue("Electricity");
      expect(within(dialog).getByLabelText("Amount")).toHaveValue("96.40");
    });

    it("closes the list with Escape and keeps the sheet open", async () => {
      renderEditor();
      const dialog = await openNewExpense();
      const name = within(dialog).getByRole("combobox", { name: "Name" });

      await userEvent.type(name, "ele{Escape}");

      expect(name).toHaveAttribute("aria-expanded", "false");
      expect(
        screen.getByRole("dialog", { name: "New expense" }),
      ).toBeInTheDocument();
      expect(name).toHaveValue("ele");
    });

    it("leaves the name as typed when nothing matches", async () => {
      renderEditor();
      const dialog = await openNewExpense();
      const name = within(dialog).getByRole("combobox", { name: "Name" });

      await userEvent.type(name, "Concert tickets");

      expect(name).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByRole("option")).not.toBeInTheDocument();
    });

    it("doesn't suggest while editing an existing expense", async () => {
      renderEditor();
      await userEvent.click(
        screen.getByRole("button", { name: "Edit Groceries" }),
      );
      const dialog = screen.getByRole("dialog", { name: "Edit expense" });

      expect(
        within(dialog).queryByRole("combobox", { name: "Name" }),
      ).not.toBeInTheDocument();
      expect(within(dialog).getByRole("textbox", { name: "Name" })).toHaveValue(
        "Groceries",
      );
    });
  });
});
