"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate, type CalendarDate } from "@/shared/lib/date";
import { monthKeyOf } from "@/shared/lib/month";
import {
  createExpense,
  markExpensePaid,
  markExpenseUnpaid,
  updateExpense,
} from "../data/expense-repository";
import {
  createRecurringExpense,
  updateRecurringExpenseFromMonth,
} from "../data/recurring-expense-repository";
import {
  deleteExpense,
  restoreDeletion,
} from "../data/expense-deletion-repository";
import { dayOfMonthOf, RECURRING_SCOPES } from "../domain/recurring-expense";
import {
  createExpenseInputSchema,
  expenseFieldsOf,
  expenseFormSchema,
  fieldErrorsFrom,
  resolvePaidOn,
  type ExpenseFormField,
  type ExpenseInput,
} from "../domain/expense-form";

export type ExpenseActionResult =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Partial<Record<ExpenseFormField, string>>;
      formError?: string;
    };

/** A delete succeeded; `deletionId` lets the person undo it. */
export type DeleteExpenseResult =
  { ok: true; deletionId: string } | { ok: false; formError: string };

const NOT_FOUND = {
  ok: false,
  formError: "This expense no longer exists. It may have been deleted.",
} as const satisfies ExpenseActionResult & DeleteExpenseResult;

const recurringScopeSchema = z.enum(RECURRING_SCOPES).default("thisMonth");

type ParsedInput =
  | { ok: true; userId: string; input: ExpenseInput }
  | { ok: false; result: ExpenseActionResult };

/**
 * Validate, then authenticate, then finish validating. The shape is checked before any
 * database work; the amount can only be read once the person's currency is known.
 */
async function parseExpenseInput(values: unknown): Promise<ParsedInput> {
  const shape = expenseFormSchema.safeParse(values);
  if (!shape.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: fieldErrorsFrom(shape.error) },
    };
  }

  const user = await getCurrentUser();
  const parsed = createExpenseInputSchema({
    currency: user.currency,
    locale: DEFAULT_LOCALE,
  }).safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) },
    };
  }

  return { ok: true, userId: user.id, input: parsed.data };
}

function today() {
  return currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
}

export async function addExpense(
  values: unknown,
): Promise<ExpenseActionResult> {
  const parsed = await parseExpenseInput(values);
  if (!parsed.ok) {
    return parsed.result;
  }

  const { isPaid, repeatMonthly } = parsed.input;
  const expense = expenseFieldsOf(parsed.input);
  const paidOn = resolvePaidOn({
    isPaid,
    date: expense.date,
    previousPaidOn: null,
    today: today(),
  });

  if (repeatMonthly) {
    await createRecurringExpense(
      parsed.userId,
      {
        ...expense,
        dayOfMonth: dayOfMonthOf(expense.date),
        startsIn: monthKeyOf(expense.date),
        endsIn: null,
      },
      paidOn,
    );
  } else {
    await createExpense(parsed.userId, { ...expense, paidOn });
  }

  refresh();
  return { ok: true };
}

export async function editExpense(
  expenseId: string,
  values: unknown,
): Promise<ExpenseActionResult> {
  if (typeof expenseId !== "string" || expenseId === "") {
    return NOT_FOUND;
  }

  const parsed = await parseExpenseInput(values);
  if (!parsed.ok) {
    return parsed.result;
  }

  const { isPaid, applyTo } = parsed.input;
  const changes = expenseFieldsOf(parsed.input);
  const paidOnFor = (previousPaidOn: CalendarDate | null) =>
    resolvePaidOn({
      isPaid,
      date: changes.date,
      previousPaidOn,
      today: today(),
    });

  // "This and future months" only means something for a month of a bill; for a
  // one-off expense it falls back to a plain edit.
  const updated =
    (applyTo === "futureMonths"
      ? await updateRecurringExpenseFromMonth(
          parsed.userId,
          expenseId,
          changes,
          paidOnFor,
        )
      : null) ??
    (await updateExpense(parsed.userId, expenseId, changes, paidOnFor));
  if (!updated) {
    return NOT_FOUND;
  }

  refresh();
  return { ok: true };
}

/**
 * Moves an expense to Recently deleted. For a month of a bill, `scope` says whether
 * only this month goes, or this month and the bill's later unpaid months (ending the
 * bill). Nothing is asked twice: the result carries what's needed to undo it.
 */
export async function removeExpense(
  expenseId: string,
  scope?: unknown,
): Promise<DeleteExpenseResult> {
  const parsedScope = recurringScopeSchema.safeParse(scope);
  if (
    typeof expenseId !== "string" ||
    expenseId === "" ||
    !parsedScope.success
  ) {
    return NOT_FOUND;
  }

  const user = await getCurrentUser();
  const deletionId = await deleteExpense(user.id, expenseId, parsedScope.data);
  if (!deletionId) {
    return NOT_FOUND;
  }

  refresh();
  return { ok: true, deletionId };
}

/** Undoes a delete, bringing back everything it removed. */
export async function undoRemoveExpense(
  deletionId: string,
): Promise<ExpenseActionResult> {
  if (typeof deletionId !== "string" || deletionId === "") {
    return { ok: false, formError: "There's nothing to undo." };
  }

  const user = await getCurrentUser();
  if (!(await restoreDeletion(user.id, deletionId))) {
    return { ok: false, formError: "There's nothing to undo." };
  }

  refresh();
  return { ok: true };
}

/**
 * Marks an unpaid expense as paid today: tapping "Mark paid" is the moment it's paid,
 * so a late payment shows as late. The editor can still set an earlier date.
 */
export async function markPaid(
  expenseId: string,
): Promise<ExpenseActionResult> {
  if (typeof expenseId !== "string" || expenseId === "") {
    return NOT_FOUND;
  }

  const user = await getCurrentUser();
  const paid = await markExpensePaid(user.id, expenseId, today);
  if (!paid) {
    return NOT_FOUND;
  }

  refresh();
  return { ok: true };
}

/** Marks a paid expense as unpaid again, e.g. after ticking it by mistake. */
export async function markUnpaid(
  expenseId: string,
): Promise<ExpenseActionResult> {
  if (typeof expenseId !== "string" || expenseId === "") {
    return NOT_FOUND;
  }

  const user = await getCurrentUser();
  if (!(await markExpenseUnpaid(user.id, expenseId))) {
    return NOT_FOUND;
  }

  refresh();
  return { ok: true };
}
