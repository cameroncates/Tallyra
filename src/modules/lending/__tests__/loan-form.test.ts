import { describe, expect, it } from "vitest";
import {
  createLoanInputSchema,
  createRepaymentInputSchema,
  loanFieldErrors,
} from "../domain/loan-form";

// Pakistani rupees have no decimals here, so "13,000" is 13000 minor units.
const CONTEXT = { currency: "PKR", locale: "en-US" };
const VALID = {
  person: "  Mother ",
  amount: "13,000",
  lentOn: "2026-12-03",
  backBy: "",
  note: "",
};

describe("createLoanInputSchema", () => {
  it("reads a loan in the person's currency", () => {
    expect(createLoanInputSchema(CONTEXT).parse(VALID)).toEqual({
      person: "Mother",
      amountMinor: 13000,
      lentOn: "2026-12-03",
      backBy: null,
      note: null,
    });
  });

  it("keeps an optional back-by date and note", () => {
    expect(
      createLoanInputSchema(CONTEXT).parse({
        ...VALID,
        backBy: "2027-02-28",
        note: "Clinic visit",
      }),
    ).toMatchObject({ backBy: "2027-02-28", note: "Clinic visit" });
  });

  it("explains what's missing or wrong, field by field", () => {
    const result = createLoanInputSchema(CONTEXT).safeParse({
      ...VALID,
      person: " ",
      amount: "0",
      backBy: "2026-12-01",
    });

    expect(result.success).toBe(false);
    expect(loanFieldErrors(result.error!)).toEqual({
      person: "Who did you lend it to?",
      amount: "The amount must be more than zero.",
      backBy: "Pick a date on or after the day you lent it.",
    });
  });
});

describe("createRepaymentInputSchema", () => {
  it("reads a repayment", () => {
    expect(
      createRepaymentInputSchema(CONTEXT).parse({
        amount: "3,000",
        paidOn: "2026-12-22",
      }),
    ).toEqual({ amountMinor: 3000, paidOn: "2026-12-22" });
  });
});
