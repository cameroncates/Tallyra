"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { resolvePaidOn } from "@/modules/expenses/domain/expense-form";
import {
  dayOfMonthOf,
  RECURRING_SCOPES,
} from "@/modules/expenses/domain/recurring-expense";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate, type CalendarDate } from "@/shared/lib/date";
import { monthKeyOf } from "@/shared/lib/month";
import {
  createIncome,
  createRecurringIncome,
  deleteIncome,
  markIncomeNotReceived,
  markIncomeReceived,
  restoreIncomeDeletion,
  updateIncome,
  updateRecurringIncomeFromMonth,
} from "../data/income-repository";
import {
  createIncomeInputSchema,
  incomeFieldErrors,
  incomeFieldsOf,
  incomeFormSchema,
  type IncomeFormField,
  type IncomeInput,
} from "../domain/income-form";

export type IncomeActionResult =
  | { ok: true }
  | {
      ok: false;
      fieldErrors?: Partial<Record<IncomeFormField, string>>;
      formError?: string;
    };

/** A delete succeeded; `deletionId` lets the person undo it. */
export type DeleteIncomeResult =
  { ok: true; deletionId: string } | { ok: false; formError: string };

const NOT_FOUND = {
  ok: false,
  formError: "This income no longer exists. It may have been deleted.",
} as const satisfies IncomeActionResult & DeleteIncomeResult;

const NOTHING_TO_UNDO = {
  ok: false,
  formError: "There's nothing to undo.",
} as const;

const recurringScopeSchema = z.enum(RECURRING_SCOPES).default("thisMonth");

const isId = (value: unknown): value is string =>
  typeof value === "string" && value !== "";

function today() {
  return currentCalendarDate(new Date(), DEFAULT_TIME_ZONE);
}

/**
 * When an entry counts as received. Same rule as a payment: a date it already has is
 * kept, and a newly received entry came on its own date, or today if that's still ahead.
 */
function receivedOnFor(isReceived: boolean, date: CalendarDate) {
  return (previousReceivedOn: CalendarDate | null) =>
    resolvePaidOn({
      isPaid: isReceived,
      date,
      previousPaidOn: previousReceivedOn,
      today: today(),
    });
}

type ParsedInput =
  | { ok: true; userId: string; input: IncomeInput }
  | { ok: false; result: IncomeActionResult };

/**
 * Validate the shape, then authenticate, then read the amount (which needs the person's
 * currency). Nothing touches the database before the shape is known to be right.
 */
async function parseIncomeInput(values: unknown): Promise<ParsedInput> {
  const shape = incomeFormSchema.safeParse(values);
  if (!shape.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: incomeFieldErrors(shape.error) },
    };
  }
  const user = await getCurrentUser();
  const parsed = createIncomeInputSchema({
    currency: user.currency,
    locale: DEFAULT_LOCALE,
  }).safeParse(values);
  if (!parsed.success) {
    return {
      ok: false,
      result: { ok: false, fieldErrors: incomeFieldErrors(parsed.error) },
    };
  }
  return { ok: true, userId: user.id, input: parsed.data };
}

export async function addIncome(values: unknown): Promise<IncomeActionResult> {
  const parsed = await parseIncomeInput(values);
  if (!parsed.ok) {
    return parsed.result;
  }
  const income = incomeFieldsOf(parsed.input);
  const receivedOn = receivedOnFor(parsed.input.isReceived, income.date)(null);

  if (parsed.input.repeatMonthly) {
    await createRecurringIncome(
      parsed.userId,
      {
        ...income,
        dayOfMonth: dayOfMonthOf(income.date),
        startsIn: monthKeyOf(income.date),
        endsIn: null,
      },
      receivedOn,
    );
  } else {
    await createIncome(parsed.userId, { ...income, receivedOn });
  }
  refresh();
  return { ok: true };
}

export async function editIncome(
  incomeId: unknown,
  values: unknown,
): Promise<IncomeActionResult> {
  if (!isId(incomeId)) {
    return NOT_FOUND;
  }
  const parsed = await parseIncomeInput(values);
  if (!parsed.ok) {
    return parsed.result;
  }
  const changes = incomeFieldsOf(parsed.input);
  const resolveReceivedOn = receivedOnFor(
    parsed.input.isReceived,
    changes.date,
  );

  // "This and future months" only means something for a month of a recurring income;
  // for a one-off it falls back to a plain edit.
  const updated =
    (parsed.input.applyTo === "futureMonths"
      ? await updateRecurringIncomeFromMonth(
          parsed.userId,
          incomeId,
          changes,
          resolveReceivedOn,
        )
      : null) ??
    (await updateIncome(parsed.userId, incomeId, changes, resolveReceivedOn));
  if (!updated) {
    return NOT_FOUND;
  }
  refresh();
  return { ok: true };
}

/** Deletes straight away; the toast's Undo calls `undoRemoveIncome`. */
export async function removeIncome(
  incomeId: unknown,
  scope?: unknown,
): Promise<DeleteIncomeResult> {
  const parsedScope = recurringScopeSchema.safeParse(scope);
  if (!isId(incomeId) || !parsedScope.success) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  const deletionId = await deleteIncome(user.id, incomeId, parsedScope.data);
  if (!deletionId) {
    return NOT_FOUND;
  }
  refresh();
  return { ok: true, deletionId };
}

export async function undoRemoveIncome(
  deletionId: unknown,
): Promise<IncomeActionResult> {
  if (!isId(deletionId)) {
    return NOTHING_TO_UNDO;
  }
  const user = await getCurrentUser();
  if (!(await restoreIncomeDeletion(user.id, deletionId))) {
    return NOTHING_TO_UNDO;
  }
  refresh();
  return { ok: true };
}

/** Tapping "Mark received" is the moment it came in, so it's received today. */
export async function markReceived(
  incomeId: unknown,
): Promise<IncomeActionResult> {
  if (!isId(incomeId)) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  if (!(await markIncomeReceived(user.id, incomeId, today()))) {
    return NOT_FOUND;
  }
  refresh();
  return { ok: true };
}

/** Back to expected, e.g. after ticking it by mistake. */
export async function markNotReceived(
  incomeId: unknown,
): Promise<IncomeActionResult> {
  if (!isId(incomeId)) {
    return NOT_FOUND;
  }
  const user = await getCurrentUser();
  if (!(await markIncomeNotReceived(user.id, incomeId))) {
    return NOT_FOUND;
  }
  refresh();
  return { ok: true };
}
