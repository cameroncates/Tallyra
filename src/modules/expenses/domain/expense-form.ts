import { z } from "zod";
import { isCalendarDate, type CalendarDate } from "@/shared/lib/date";
import {
  fieldErrorsFrom as fieldErrorsForFields,
  moneyAmountSchema,
  type MoneyContext,
} from "@/shared/lib/form-schema";
import { EXPENSE_CATEGORY_IDS } from "./categories";
import type { NewExpense } from "./expense";
import { RECURRING_SCOPES, type RecurringScope } from "./recurring-expense";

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
  /** New expenses only: make it a bill that comes back every month. */
  repeatMonthly: z.boolean().default(false),
  /** Months of a bill only: whether an edit also changes the bill's later months. */
  applyTo: z.enum(RECURRING_SCOPES).default("thisMonth"),
});

export type ExpenseFormValues = z.input<typeof expenseFormSchema>;
export type ExpenseFormField = keyof ExpenseFormValues;

export interface ExpenseInput extends Omit<NewExpense, "paidOn"> {
  isPaid: boolean;
  repeatMonthly: boolean;
  applyTo: RecurringScope;
}

/** The form schema, finished with the amount read in the person's currency and locale. */
export function createExpenseInputSchema(context: MoneyContext) {
  return expenseFormSchema
    .extend({ amount: moneyAmountSchema(context) })
    .transform((values): ExpenseInput => ({
      name: values.name,
      category: values.category,
      amountMinor: values.amount,
      date: values.date,
      isPaid: values.isPaid,
      note: values.note === "" ? null : values.note,
      repeatMonthly: values.repeatMonthly,
      applyTo: values.applyTo,
    }));
}

/** The expense's own fields from the form input, without the form-only options. */
export function expenseFieldsOf(
  input: ExpenseInput,
): Omit<NewExpense, "paidOn"> {
  return {
    name: input.name,
    category: input.category,
    amountMinor: input.amountMinor,
    date: input.date,
    note: input.note,
  };
}

/** When something is paid now: on its own date, or today if that date is still ahead. */
export function paymentDate(
  date: CalendarDate,
  today: CalendarDate,
): CalendarDate {
  return date <= today ? date : today;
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
  return paymentDate(date, today);
}

/** First error message per field, in the shape a form needs. */
export function fieldErrorsFrom(
  error: z.ZodError,
): Partial<Record<ExpenseFormField, string>> {
  return fieldErrorsForFields(
    error,
    Object.keys(expenseFormSchema.shape) as ExpenseFormField[],
  );
}
