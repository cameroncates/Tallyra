import { z } from "zod";
import { isCalendarDate, type CalendarDate } from "@/shared/lib/date";
import { parseMoneyInput, type MoneyInputError } from "@/shared/lib/money";
import { EXPENSE_CATEGORY_IDS } from "./categories";
import type { NewExpense } from "./expense";

export const EXPENSE_NAME_MAX_LENGTH = 80;
export const EXPENSE_NOTE_MAX_LENGTH = 500;

/**
 * What the form holds, as typed. The amount stays text here because reading it needs
 * the person's currency; `createExpenseInputSchema` finishes the job.
 */
export const expenseFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Give it a name." })
    .max(EXPENSE_NAME_MAX_LENGTH, {
      error: `Keep the name under ${EXPENSE_NAME_MAX_LENGTH} characters.`,
    }),
  amount: z.string(),
  category: z.enum(EXPENSE_CATEGORY_IDS, { error: "Pick a category." }),
  date: z.string().refine(isCalendarDate, { error: "Pick a date." }),
  isPaid: z.boolean(),
  note: z
    .string()
    .trim()
    .max(EXPENSE_NOTE_MAX_LENGTH, {
      error: `Keep the note under ${EXPENSE_NOTE_MAX_LENGTH} characters.`,
    }),
});

export type ExpenseFormValues = z.input<typeof expenseFormSchema>;
export type ExpenseFormField = keyof ExpenseFormValues;

const AMOUNT_ERROR_MESSAGES: Readonly<Record<MoneyInputError, string>> = {
  empty: "Enter an amount.",
  invalid: "Enter an amount like 12.50.",
  "not-positive": "The amount must be more than zero.",
  "too-precise": "That has more decimals than your currency uses.",
  "too-large": "That amount is too large.",
};

export interface ExpenseInput extends Omit<NewExpense, "paidOn"> {
  isPaid: boolean;
}

type MoneyContext = { currency: string; locale: string };

/** Typed amount → minor units, as a field of its own so its error shows with the others. */
function amountSchema(context: MoneyContext) {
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

/** The form schema, finished with the amount read in the person's currency and locale. */
export function createExpenseInputSchema(context: MoneyContext) {
  return expenseFormSchema
    .extend({ amount: amountSchema(context) })
    .transform((values): ExpenseInput => ({
      name: values.name,
      category: values.category,
      amountMinor: values.amount,
      date: values.date,
      isPaid: values.isPaid,
      note: values.note === "" ? null : values.note,
    }));
}

/**
 * When an expense counts as paid. An existing payment date is kept; a newly paid
 * expense is paid on its own date, or today if that date is still in the future.
 */
export function resolvePaidOn({
  isPaid,
  date,
  previousPaidOn,
  today,
}: {
  isPaid: boolean;
  date: CalendarDate;
  previousPaidOn: CalendarDate | null;
  today: CalendarDate;
}): CalendarDate | null {
  if (!isPaid) {
    return null;
  }
  if (previousPaidOn) {
    return previousPaidOn;
  }
  return date <= today ? date : today;
}

/** First error message per field, in the shape a form needs. */
export function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<ExpenseFormField, string>> {
  const errors: Partial<Record<ExpenseFormField, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && field in expenseFormSchema.shape) {
      errors[field as ExpenseFormField] ??= issue.message;
    }
  }
  return errors;
}

/**
 * What the date means, as the form's label: a bill (anything unpaid, or a month of a
 * recurring bill) has a due date; a paid one-off expense is dated when it was spent.
 */
export function expenseDateLabel({
  isPaid,
  isRecurring,
}: {
  isPaid: boolean;
  isRecurring: boolean;
}): "Due date" | "Spent on" {
  return isPaid && !isRecurring ? "Spent on" : "Due date";
}
