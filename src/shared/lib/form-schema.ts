import { z } from "zod";
import { parseMoneyInput, type MoneyInputError } from "./money";

const AMOUNT_ERROR_MESSAGES: Readonly<Record<MoneyInputError, string>> = {
  empty: "Enter an amount.",
  invalid: "Enter an amount like 12.50.",
  "not-positive": "The amount must be more than zero.",
  "too-precise": "That has more decimals than your currency uses.",
  "too-large": "That amount is too large.",
};

export interface MoneyContext {
  currency: string;
  locale: string;
}

/**
 * A typed amount → minor units, in the person's currency and locale. A field schema of
 * its own, so its error shows next to the amount with the form's other errors.
 */
export function moneyAmountSchema(context: MoneyContext) {
  return z.string().transform((value, ctx) => {
    const amount = parseMoneyInput(value, context);
    if (!amount.ok) {
      ctx.addIssue({
        code: "custom",
        message: AMOUNT_ERROR_MESSAGES[amount.error],
      });
      return z.NEVER;
    }
    return amount.amountMinor;
  });
}

/** The first error message for each of `fields`, in the shape a form needs. */
export function fieldErrorsFrom<Field extends string>(
  error: z.ZodError,
  fields: readonly Field[],
): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (
      typeof field === "string" &&
      (fields as readonly string[]).includes(field)
    ) {
      errors[field as Field] ??= issue.message;
    }
  }
  return errors;
}
