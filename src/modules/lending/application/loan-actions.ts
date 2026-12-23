"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import {
  addRepayment,
  createLoan,
  deleteLoan,
  removeRepayment,
  restoreLoan,
  undoWriteOff,
  updateLoan,
  writeOffLoan,
} from "../data/loan-repository";
import type { NewLoan } from "../domain/loan";
import {
  createLoanInputSchema,
  createRepaymentInputSchema,
  LOAN_EDIT_ERRORS,
  loanFieldErrors,
  loanFormSchema,
  REPAYMENT_ERRORS,
  repaymentFieldErrors,
  repaymentFormSchema,
  writeOffSchema,
  type LoanFormField,
  type RepaymentFormField,
} from "../domain/loan-form";

export type LoanActionResult =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Partial<Record<LoanFormField, string>>;
      formError?: string;
    };

export type RepaymentActionResult =
  | { ok: true; repaymentId: string }
  | {
      ok: false;
      fieldErrors?: Partial<Record<RepaymentFormField, string>>;
      formError?: string;
    };

export type WriteOffActionResult =
  { ok: true; amountMinor: number } | { ok: false; formError: string };

export type SimpleActionResult =
  { ok: true } | { ok: false; formError: string };

const NOT_FOUND = {
  ok: false,
  formError: "This loan no longer exists. It may have been deleted.",
} as const;

function today() {
  return currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
}

const isId = (value: unknown): value is string =>
  typeof value === "string" && value !== "";

type Parsed<Value, Failure> =
  { ok: true; userId: string; value: Value } | { ok: false; result: Failure };

/**
 * Validate the shape, then authenticate, then read the amount (which needs the person's
 * currency). Nothing touches the database before the shape is known to be right.
 */
async function parseLoan(
  values: unknown,
): Promise<Parsed<NewLoan, LoanActionResult>> {
  const shape = loanFormSchema.safeParse(values);
  if (!shape.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: loanFieldErrors(shape.error) },
    };
  }
  const user = await getCurrentUser();
  const parsed = createLoanInputSchema({
    currency: user.currency,
    locale: DEFAULT_LOCALE,
  }).safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: loanFieldErrors(parsed.error) },
    };
  }
  return { ok: true, userId: user.id, value: parsed.data };
}

export async function addLoan(values: unknown): Promise<LoanActionResult> {
  const parsed = await parseLoan(values);
  if (!parsed.ok) {
    return parsed.result;
  }
  await createLoan(parsed.userId, parsed.value);
  refresh();
  return { ok: true };
}

export async function editLoan(
  loanId: unknown,
  values: unknown,
): Promise<LoanActionResult> {
  if (!isId(loanId)) {
    return NOT_FOUND;
  }
  const parsed = await parseLoan(values);
  if (!parsed.ok) {
    return parsed.result;
  }
  const result = await updateLoan(parsed.userId, loanId, parsed.value);
  if (!result.ok) {
    if (result.error === "not-found") {
      return NOT_FOUND;
    }
    const { field, message } = LOAN_EDIT_ERRORS[result.error];
    return { ok: false, fieldErrors: { [field]: message } };
  }
  refresh();
  return { ok: true };
}

/** Deletes straight away; the toast's Undo calls `undoRemoveLoan`. */
export async function removeLoan(loanId: unknown): Promise<SimpleActionResult> {
  if (!isId(loanId)) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  if (!(await deleteLoan(user.id, loanId))) {
    return NOT_FOUND;
  }
  refresh();
  return { ok: true };
}

export async function undoRemoveLoan(
  loanId: unknown,
): Promise<SimpleActionResult> {
  if (!isId(loanId)) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  if (!(await restoreLoan(user.id, loanId))) {
    return { ok: false, formError: "There's nothing to undo." };
  }
  refresh();
  return { ok: true };
}

export async function logRepayment(
  loanId: unknown,
  values: unknown,
): Promise<RepaymentActionResult> {
  if (!isId(loanId)) {
    return NOT_FOUND;
  }
  const shape = repaymentFormSchema.safeParse(values);
  if (!shape.success) {
    return { ok: false, fieldErrors: repaymentFieldErrors(shape.error) };
  }
  const user = await getCurrentUser();
  const parsed = createRepaymentInputSchema({
    currency: user.currency,
    locale: DEFAULT_LOCALE,
  }).safeParse(values);
  if (!parsed.success) {
    return { ok: false, fieldErrors: repaymentFieldErrors(parsed.error) };
  }

  const result = await addRepayment(user.id, loanId, parsed.data, today());
  if (!result.ok) {
    if (result.error === "not-found") {
      return NOT_FOUND;
    }
    const { field, message } = REPAYMENT_ERRORS[result.error];
    return field
      ? { ok: false, fieldErrors: { [field]: message } }
      : { ok: false, formError: message };
  }
  refresh();
  return { ok: true, repaymentId: result.repaymentId };
}

export async function undoRepayment(
  repaymentId: unknown,
): Promise<SimpleActionResult> {
  if (!isId(repaymentId)) {
    return { ok: false, formError: "There's nothing to undo." };
  }
  const user = await getCurrentUser();
  if (!(await removeRepayment(user.id, repaymentId))) {
    return { ok: false, formError: "There's nothing to undo." };
  }
  refresh();
  return { ok: true };
}

export async function writeOff(
  loanId: unknown,
  values: unknown,
): Promise<WriteOffActionResult> {
  const parsed = writeOffSchema.safeParse(values);
  if (!isId(loanId) || !parsed.success) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  const result = await writeOffLoan(
    user.id,
    loanId,
    parsed.data.category,
    today(),
  );
  if (!result.ok) {
    return result.error === "not-found"
      ? NOT_FOUND
      : { ok: false, formError: REPAYMENT_ERRORS.settled.message };
  }
  refresh();
  return { ok: true, amountMinor: result.amountMinor };
}

export async function undoWriteOffLoan(
  loanId: unknown,
): Promise<SimpleActionResult> {
  if (!isId(loanId)) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  if (!(await undoWriteOff(user.id, loanId))) {
    return { ok: false, formError: "There's nothing to undo." };
  }
  refresh();
  return { ok: true };
}
