import { describe, expect, it } from "vitest";
import {
  createIncomeInputSchema,
  incomeFieldErrors,
  incomeFieldsOf,
  incomeFormSchema,
} from "../domain/income-form";

const VALUES = {
  name: "  Salary ",
  amount: "900,000.00",
  date: "2026-12-01",
  isReceived: true,
  note: "",
  repeatMonthly: true,
};

describe("income form", () => {
  it("reads the amount in the person's currency and trims the text", () => {
    const parsed = createIncomeInputSchema({
      currency: "USD",
      locale: "en-US",
    }).parse(VALUES);

    expect(parsed).toEqual({
      name: "Salary",
      amountMinor: 90000000,
      date: "2026-12-01",
      isReceived: true,
      note: null,
      repeatMonthly: true,
      applyTo: "thisMonth",
    });
    expect(incomeFieldsOf(parsed)).toEqual({
      name: "Salary",
      amountMinor: 90000000,
      date: "2026-12-01",
      note: null,
    });
  });

  it("reads currencies without decimals", () => {
    const parsed = createIncomeInputSchema({
      currency: "PKR",
      locale: "en-US",
    }).parse({ ...VALUES, amount: "250,000" });
    expect(parsed.amountMinor).toBe(250000);
  });

  it("says what's wrong with every field at once", () => {
    const result = createIncomeInputSchema({
      currency: "USD",
      locale: "en-US",
    }).safeParse({ ...VALUES, name: " ", amount: "", date: "soon" });

    expect(result.success).toBe(false);
    expect(result.error && incomeFieldErrors(result.error)).toEqual({
      name: "Where does it come from?",
      amount: "Enter an amount.",
      date: "Pick a date.",
    });
  });

  it("checks the shape before the amount is read", () => {
    const result = incomeFormSchema.safeParse({ ...VALUES, isReceived: "yes" });
    expect(result.success).toBe(false);
  });
});
