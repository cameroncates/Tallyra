import { describe, expect, it } from "vitest";
import {
  createExpenseInputSchema,
  expenseDateLabel,
  expenseFormSchema,
  fieldErrorsFrom,
  resolvePaidOn,
  type ExpenseFormValues,
} from "../domain/expense-form";

const USD = { currency: "USD", locale: "en-US" };

function buildFormValues(
  overrides: Partial<ExpenseFormValues> = {},
): ExpenseFormValues {
  return {
    name: "Groceries",
    amount: "212.35",
    category: "groceries",
    date: "2026-12-01",
    isPaid: true,
    note: "",
    ...overrides,
  };
}

function errorsFor(values: unknown, context = USD) {
  const result = createExpenseInputSchema(context).safeParse(values);
  return result.success ? {} : fieldErrorsFrom(result.error);
}

describe("createExpenseInputSchema", () => {
  it("turns what was typed into an exact expense", () => {
    expect(
      createExpenseInputSchema(USD).parse(
        buildFormValues({
          name: "  Electricity ",
          amount: "$1,096.40",
          note: "  Winter rate ",
        }),
      ),
    ).toEqual({
      name: "Electricity",
      category: "groceries",
      amountMinor: 109640,
      date: "2026-12-01",
      isPaid: true,
      note: "Winter rate",
    });
  });

  it("stores an empty note as no note", () => {
    expect(
      createExpenseInputSchema(USD).parse(buildFormValues({ note: "   " }))
        .note,
    ).toBeNull();
  });

  it("reads the amount in the person's locale", () => {
    expect(
      createExpenseInputSchema({ currency: "EUR", locale: "de-DE" }).parse(
        buildFormValues({ amount: "1.450,50" }),
      ).amountMinor,
    ).toBe(145050);
  });

  it.each([
    [{ name: "  " }, "name", "Give it a name."],
    [{ name: "x".repeat(81) }, "name", "Keep the name under 80 characters."],
    [{ amount: "" }, "amount", "Enter an amount."],
    [{ amount: "12a" }, "amount", "Enter an amount like 12.50."],
    [{ amount: "0" }, "amount", "The amount must be more than zero."],
    [
      { amount: "1.005" },
      "amount",
      "That has more decimals than your currency uses.",
    ],
    [{ category: "" }, "category", "Pick a category."],
    [{ category: "pets" }, "category", "Pick a category."],
    [{ date: "" }, "date", "Pick a date."],
    [{ date: "2026-02-30" }, "date", "Pick a date."],
    [{ note: "x".repeat(501) }, "note", "Keep the note under 500 characters."],
  ])("explains %j", (overrides, field, message) => {
    expect(
      errorsFor(buildFormValues(overrides as Partial<ExpenseFormValues>)),
    ).toEqual({
      [field]: message,
    });
  });

  it("rejects input that isn't a form at all", () => {
    expect(expenseFormSchema.safeParse(null).success).toBe(false);
    expect(errorsFor({ ...buildFormValues(), isPaid: "yes" })).toHaveProperty(
      "isPaid",
    );
  });
});

describe("resolvePaidOn", () => {
  const today = "2026-12-13";

  it("is empty while unpaid", () => {
    expect(
      resolvePaidOn({
        isPaid: false,
        date: "2026-12-01",
        previousPaidOn: "2026-12-02",
        today,
      }),
    ).toBeNull();
  });

  it("keeps an existing payment date", () => {
    expect(
      resolvePaidOn({
        isPaid: true,
        date: "2026-12-01",
        previousPaidOn: "2026-12-05",
        today,
      }),
    ).toBe("2026-12-05");
  });

  it("uses the expense's own date when it has passed", () => {
    expect(
      resolvePaidOn({
        isPaid: true,
        date: "2026-12-01",
        previousPaidOn: null,
        today,
      }),
    ).toBe("2026-12-01");
  });

  it("uses today for an expense dated in the future", () => {
    expect(
      resolvePaidOn({
        isPaid: true,
        date: "2026-12-20",
        previousPaidOn: null,
        today,
      }),
    ).toBe(today);
  });
});

describe("expenseDateLabel", () => {
  it.each([
    [{ isPaid: true, isRecurring: false }, "Spent on"],
    [{ isPaid: false, isRecurring: false }, "Due date"],
    [{ isPaid: true, isRecurring: true }, "Due date"],
    [{ isPaid: false, isRecurring: true }, "Due date"],
  ])("%j → %s", (input, label) => {
    expect(expenseDateLabel(input)).toBe(label);
  });
});
