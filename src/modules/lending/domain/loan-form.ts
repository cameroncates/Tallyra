import { z } from "zod";
import type { ExpenseCategoryId } from "@/modules/expenses/domain/categories";
import { isCalendarDate } from "@/shared/lib/date";
import {
  fieldErrorsFrom,
  moneyAmountSchema,
  type MoneyContext,
} from "@/shared/lib/form-schema";
import type { LoanEditError, NewLoan, Repayment, RepaymentError } from "./loan";

export const LOAN_PERSON_MAX_LENGTH = 80;
export const LOAN_NOTE_MAX_LENGTH = 500;

const loanFields = z.object({
  person: z
    .string()
    .trim()
    .min(1, { error: "Who did you lend it to?" })
    .max(LOAN_PERSON_MAX_LENGTH, {
      error: `Keep the name under ${LOAN_PERSON_MAX_LENGTH} characters.`,
    }),
  amount: z.string(),
  lentOn: z.string().refine(isCalendarDate, { error: "Pick a date." }),
  /** Empty when they didn't say. */
  backBy: z.string().refine((value) => value === "" || isCalendarDate(value), {
    error: "Pick a date.",
  }),
  note: z
    .string()
    .trim()
    .max(LOAN_NOTE_MAX_LENGTH, {
      error: `Keep the note under ${LOAN_NOTE_MAX_LENGTH} characters.`,
    }),
});

type LoanDates = { lentOn: string; backBy: string };

const BACK_BY_CHECK = {
  path: ["backBy"],
  error: "Pick a date on or after the day you lent it.",
  // Checked even when another field (say, the amount) is wrong, so every error shows at once.
  when: ({ value }: { value: unknown }) => {
    const dates = value as Partial<LoanDates> | undefined;
    return isCalendarDate(dates?.lentOn) && isCalendarDate(dates?.backBy);
  },
};

const backByOnOrAfterLentOn = (values: LoanDates) =>
  values.backBy === "" || values.backBy >= values.lentOn;

/** A loan as the form holds it. The amount stays text until the currency is known. */
export const loanFormSchema = loanFields.refine(
  backByOnOrAfterLentOn,
  BACK_BY_CHECK,
);

export type LoanFormValues = z.input<typeof loanFormSchema>;
export type LoanFormField = keyof LoanFormValues;
export const LOAN_FORM_FIELDS = [
  "person",
  "amount",
  "lentOn",
  "backBy",
  "note",
] as const satisfies readonly LoanFormField[];

/** The form schema, finished with the amount read in the person's currency. */
export function createLoanInputSchema(context: MoneyContext) {
  return loanFields
    .extend({ amount: moneyAmountSchema(context) })
    .refine(backByOnOrAfterLentOn, BACK_BY_CHECK)
    .transform((values): NewLoan => ({
      person: values.person,
      amountMinor: values.amount,
      lentOn: values.lentOn,
      backBy: values.backBy === "" ? null : values.backBy,
      note: values.note === "" ? null : values.note,
    }));
}

export function loanFieldErrors(error: z.ZodError) {
  return fieldErrorsFrom(error, LOAN_FORM_FIELDS);
}

export const repaymentFormSchema = z.object({
  amount: z.string(),
  paidOn: z.string().refine(isCalendarDate, { error: "Pick a date." }),
});

export type RepaymentFormValues = z.input<typeof repaymentFormSchema>;
export type RepaymentFormField = keyof RepaymentFormValues;
export const REPAYMENT_FORM_FIELDS = [
  "amount",
  "paidOn",
] as const satisfies readonly RepaymentFormField[];
export type NewRepayment = Omit<Repayment, "id">;

export function createRepaymentInputSchema(context: MoneyContext) {
  return repaymentFormSchema
    .extend({ amount: moneyAmountSchema(context) })
    .transform((values): NewRepayment => ({
      amountMinor: values.amount,
      paidOn: values.paidOn,
    }));
}

export function repaymentFieldErrors(error: z.ZodError) {
  return fieldErrorsFrom(error, REPAYMENT_FORM_FIELDS);
}

/** Where a broken rule shows, and what it says. */
export const REPAYMENT_ERRORS: Readonly<
  Record<RepaymentError, { field: RepaymentFormField | null; message: string }>
> = {
  settled: { field: null, message: "This loan is already settled." },
  "before-lent": {
    field: "paidOn",
    message: "Pick a date on or after the day you lent it.",
  },
  "in-future": { field: "paidOn", message: "That date hasn't happened yet." },
  "too-much": {
    field: "amount",
    message: "That's more than is still owed.",
  },
};

/** Where a broken edit rule shows, and what it says. */
export const LOAN_EDIT_ERRORS: Readonly<
  Record<LoanEditError, { field: LoanFormField; message: string }>
> = {
  "below-paid-back": {
    field: "amount",
    message: "That's less than has already been paid back.",
  },
  "written-off": {
    field: "amount",
    message: "A written-off loan keeps its amount.",
  },
  "after-repayment": {
    field: "lentOn",
    message: "Pick a date on or before the first repayment.",
  },
};

/** What a written-off loan is recorded as: an expense in one of these categories. */
export const WRITE_OFF_CATEGORIES = [
  "family",
  "gifts",
] as const satisfies readonly ExpenseCategoryId[];
export type WriteOffCategory = (typeof WRITE_OFF_CATEGORIES)[number];

export const writeOffSchema = z.object({
  category: z.enum(WRITE_OFF_CATEGORIES),
});
