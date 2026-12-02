import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { markPaid } from "../application/expense-actions";
import { MarkPaidButton } from "../ui/mark-paid-button";

vi.mock("../application/expense-actions", () => ({ markPaid: vi.fn() }));

const markPaidMock = vi.mocked(markPaid);

describe("MarkPaidButton", () => {
  beforeEach(() => {
    markPaidMock.mockReset();
  });

  it("names the expense it pays", () => {
    render(
      <MarkPaidButton expenseId="electricity" expenseName="Electricity" />,
    );

    expect(
      screen.getByRole("button", { name: "Mark Electricity paid" }),
    ).toHaveTextContent("Mark paid");
  });

  it("shows it as paid straight away and saves it", async () => {
    markPaidMock.mockResolvedValue({ ok: true });
    render(
      <MarkPaidButton expenseId="electricity" expenseName="Electricity" />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Mark Electricity paid" }),
    );

    const button = screen.getByRole("button", {
      name: "Electricity marked paid",
    });
    expect(button).toHaveTextContent("Paid");
    expect(button).toBeDisabled();
    expect(markPaidMock).toHaveBeenCalledWith("electricity");
  });

  it("offers to try again when saving fails", async () => {
    markPaidMock.mockResolvedValue({ ok: false, formError: "Gone" });
    render(
      <MarkPaidButton expenseId="electricity" expenseName="Electricity" />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Mark Electricity paid" }),
    );

    expect(
      await screen.findByRole("button", { name: "Mark Electricity paid" }),
    ).toHaveTextContent("Try again");
  });
});
