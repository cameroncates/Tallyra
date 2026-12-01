import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { MoneyInput } from "../money-input";

function AmountField({
  currency = "USD",
  locale = "en-US",
  initial = "",
}: {
  currency?: string;
  locale?: string;
  initial?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <MoneyInput
      aria-label="Amount"
      value={value}
      onChange={setValue}
      currency={currency}
      locale={locale}
    />
  );
}

function getAmount(): HTMLInputElement {
  return screen.getByRole("textbox", { name: "Amount" });
}

describe("MoneyInput", () => {
  it("groups digits as they're typed", async () => {
    render(<AmountField />);

    await userEvent.type(getAmount(), "1234567");

    expect(getAmount()).toHaveValue("1,234,567");
  });

  it("follows the locale's separators", async () => {
    render(<AmountField currency="EUR" locale="de-DE" />);

    await userEvent.type(getAmount(), "17000,5");

    expect(getAmount()).toHaveValue("17.000,5");
  });

  it("keeps typing at the cursor when a comma appears before it", async () => {
    render(<AmountField initial="1,000" />);
    const input = getAmount();

    // Cursor after "1", then type "2": "12,000" with the cursor after "12".
    input.setSelectionRange(1, 1);
    await userEvent.type(input, "2", {
      initialSelectionStart: 1,
      initialSelectionEnd: 1,
    });

    expect(input).toHaveValue("12,000");
    expect(input.selectionStart).toBe(2);
  });

  it("deletes the digit before a comma on Backspace instead of getting stuck", async () => {
    render(<AmountField initial="17,000" />);
    const input = getAmount();

    // Cursor right after the comma: "17,|000".
    await userEvent.type(input, "{Backspace}", {
      initialSelectionStart: 3,
      initialSelectionEnd: 3,
    });

    expect(input).toHaveValue("1,000");
  });

  it("shows the currency symbol", () => {
    render(<AmountField currency="EUR" locale="de-DE" />);

    expect(screen.getByText("€")).toBeInTheDocument();
  });

  it("leaves pasted text that isn't an amount as pasted, for the form to flag", async () => {
    render(<AmountField currency="EUR" locale="de-DE" />);
    const input = getAmount();
    input.focus();

    await userEvent.paste("12.50");

    expect(input).toHaveValue("12.50");
  });

  it("groups pasted text that is a clean amount", async () => {
    render(<AmountField />);
    getAmount().focus();

    await userEvent.paste("$17000.25");

    expect(getAmount()).toHaveValue("17,000.25");
  });
});
