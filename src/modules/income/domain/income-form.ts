import { z } from "zod";
import {
  RECURRING_SCOPES,
  type RecurringScope,
} from "@/modules/expenses/domain/recurring-expense";
import { isCalendarDate } from "@/shared/lib/date";
import {
  fieldErrorsFrom,
  moneyAmountSchema,
  type MoneyContext,
} from "@/shared/lib/form-schema";
import type { NewIncome } from "./income";

export const INCOME_NAME_MAX_LENGTH = 80;
export const INCOME_NOTE_MAX_LENGTH = 500;

/**
 * What the form holds, as typed. The amount stays text here because reading it needs
 * the person's currency; `createIncomeInputSchema` finishes the job.
 */
export const incomeFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Where does it come from?" })
    .max(INCOME_NAME_MAX_LENGTH, {
      error: `Keep the name under ${INCOME_NAME_MAX_LENGTH} characters.`,
    }),
  amount: z.string(),
  date: z.string().refine(isCalendarDate, { error: "Pick a date." }),
  isReceived: z.boolean(),
  note: z
    .string()
    .trim()
    .max(INCOME_NOTE_MAX_LENGTH, {
      error: `Keep the note under ${INCOME_NOTE_MAX_LENGTH} characters.`,
    }),
  /** New income only: make it come back every month. */
  repeatMonthly: z.boolean().default(false),
  /** Months of a recurring income only: whether an edit also changes its later months. */
  applyTo: z.enum(RECURRING_SCOPES).default("thisMonth"),
});

export type IncomeFormValues = z.input<typeof incomeFormSchema>;
export type IncomeFormField = keyof IncomeFormValues;
const INCOME_FORM_FIELDS = Object.keys(
  incomeFormSchema.shape,
) as IncomeFormField[];

export interface IncomeInput extends Omit<NewIncome, "receivedOn"> {
  isReceived: boolean;
  repeatMonthly: boolean;
  applyTo: RecurringScope;
}

/** The form schema, finished with the amount read in the person's currency and locale. */
export function createIncomeInputSchema(context: MoneyContext) {
  return incomeFormSchema
    .extend({ amount: moneyAmountSchema(context) })
    .transform((values): IncomeInput => ({
      name: values.name,
      amountMinor: values.amount,
      date: values.date,
      isReceived: values.isReceived,
      note: values.note === "" ? null : values.note,
      repeatMonthly: values.repeatMonthly,
      applyTo: values.applyTo,
    }));
}

/** The income's own fields from the form input, without the form-only options. */
export function incomeFieldsOf(
  input: IncomeInput,
): Omit<NewIncome, "receivedOn"> {
  return {
    name: input.name,
    amountMinor: input.amountMinor,
    date: input.date,
    note: input.note,
  };
}

export function incomeFieldErrors(error: z.ZodError) {
  return fieldErrorsFrom(error, INCOME_FORM_FIELDS);
}
