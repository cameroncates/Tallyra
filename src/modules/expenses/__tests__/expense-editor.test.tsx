import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addExpense,
  editExpense,
  removeExpense,
} from "../application/expense-actions";
import type { Expense } from "../domain/expense";
import {
  AddExpenseButton,
  EditExpenseButton,
  ExpenseEditorProvider,
} from "../ui/expense-editor";
import { buildExpense } from "./factories";

vi.mock("../application/expense-actions", () => ({
  addExpense: vi.fn(),
  editExpense: vi.fn(),
  removeExpense: vi.fn(),
}));

const addExpenseMock = vi.mocked(addExpense);
const editExpenseMock = vi.mocked(editExpense);
const removeExpenseMock = vi.mocked(removeExpense);

const GROCERIES = buildExpense({
  id: "groceries",
  name: "Groceries",
  category: "groceries",
  amountMinor: 21235,
  date: "2026-12-01",
  paidOn: "2026-12-01",
  note: "Weekly shop",
});

function renderEditor(expense: Expense = GROCERIES) {
  return render(
    <ExpenseEditorProvider
      currency="USD"
      locale="en-US"
      defaultDate="2026-12-13"
      today="2026-12-13"
    >
      <AddExpenseButton placement="inline" />
      <EditExpenseButton expense={expense}>{expense.name}</EditExpenseButton>
    </ExpenseEditorProvider>,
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
        name: "Due date Sun, Dec 13, 2026",
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("switch", { name: /Paid/ })).toBeChecked();
    expect(
      within(dialog).queryByRole("button", { name: "Delete" }),
    ).not.toBeInTheDocument();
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

  it("asks for confirmation before deleting", async () => {
    removeExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    await userEvent.click(
      screen.getByRole("button", { name: "Edit Groceries" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Edit expense" });

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );
    expect(removeExpenseMock).not.toHaveBeenCalled();
    expect(within(dialog).getByText("Delete it?")).toBeInTheDocument();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete" }),
    );
    expect(removeExpenseMock).toHaveBeenCalledWith("groceries");
  });

  it("explains a recurring bill's month and doesn't offer to delete it", async () => {
    renderEditor(
      buildExpense({ name: "Rent", recurringExpenseId: "bill-rent" }),
    );

    await userEvent.click(screen.getByRole("button", { name: "Edit Rent" }));
    const dialog = screen.getByRole("dialog", { name: "Edit expense" });

    expect(
      within(dialog).getByText(/Changes here apply to this month only/),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Delete" }),
    ).not.toBeInTheDocument();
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
        name: "Due date Sun, Dec 13, 2026",
      }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("picks the date from the calendar", async () => {
    addExpenseMock.mockResolvedValue({ ok: true });
    renderEditor();
    const dialog = await openNewExpense();

    const dateButton = within(dialog).getByRole("button", {
      name: "Due date Sun, Dec 13, 2026",
    });
    await userEvent.click(dateButton);
    expect(dateButton).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Tuesday, December 8, 2026" }),
    );

    expect(dateButton).toHaveAttribute("aria-expanded", "false");
    expect(dateButton).toHaveAccessibleName("Due date Tue, Dec 8, 2026");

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
});
