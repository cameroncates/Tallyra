"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import {
  createExpense,
  deleteOneOffExpense,
  findExpense,
  updateExpense,
} from "../data/expense-repository";
import {
  createExpenseInputSchema,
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

const NOT_FOUND: ExpenseActionResult = {
  ok: false,
  formError: "This expense no longer exists. It may have been deleted.",
};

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

  const { isPaid, ...expense } = parsed.input;
  await createExpense(parsed.userId, {
    ...expense,
    paidOn: resolvePaidOn({
      isPaid,
      date: expense.date,
      previousPaidOn: null,
      today: today(),
    }),
  });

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

  const { isPaid, ...changes } = parsed.input;
  const updated = await updateExpense(
    parsed.userId,
    expenseId,
    changes,
    (previousPaidOn) =>
      resolvePaidOn({
        isPaid,
        date: changes.date,
        previousPaidOn,
        today: today(),
      }),
  );
  if (!updated) {
    return NOT_FOUND;
  }

  refresh();
  return { ok: true };
}

export async function removeExpense(
  expenseId: string,
): Promise<ExpenseActionResult> {
  if (typeof expenseId !== "string" || expenseId === "") {
    return NOT_FOUND;
  }

  const user = await getCurrentUser();
  const expense = await findExpense(user.id, expenseId);
  if (!expense) {
    return NOT_FOUND;
  }
  if (expense.recurringExpenseId) {
    return {
      ok: false,
      formError:
        "This is part of a recurring bill, so it can't be deleted on its own.",
    };
  }

  await deleteOneOffExpense(user.id, expenseId);
  refresh();
  return { ok: true };
}
