"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { DEFAULT_TIME_ZONE } from "@/shared/config/locale";
import { currentCalendarDate } from "@/shared/lib/date";
import {
  isMonthKey,
  monthKeyOf,
  nextMonthKey,
  type MonthKey,
} from "@/shared/lib/month";
import {
  completeMonthForUser,
  findLastCompletedMonth,
  reopenMonthForUser,
} from "../data/month-completion-repository";
import {
  canCompleteMonth,
  canReopenMonth,
  type MonthProgress,
} from "../domain/month-completion";

export type CompleteMonthResult =
  | {
      ok: true;
      carriedCount: number;
      carriedIncomeCount: number;
      nextMonth: MonthKey;
    }
  | { ok: false; formError: string };

export type ReopenMonthResult =
  | { ok: true; returnedCount: number; returnedIncomeCount: number }
  | { ok: false; formError: string };

const monthSchema = z.string().refine(isMonthKey);

const CANT_COMPLETE = {
  ok: false,
  formError: "This month can't be completed right now. Refresh and try again.",
} as const;

const CANT_REOPEN = {
  ok: false,
  formError: "This month can't be reopened any more. Refresh and try again.",
} as const;

async function progressOf(userId: string): Promise<MonthProgress> {
  return {
    calendarMonth: monthKeyOf(
      currentCalendarDate(new Date(), DEFAULT_TIME_ZONE),
    ),
    lastCompletedMonth: await findLastCompletedMonth(userId),
  };
}

/**
 * Completes the working month, carrying its unpaid one-off expenses and its one-off
 * income still expected into the next.
 */
export async function completeMonth(
  month: unknown,
): Promise<CompleteMonthResult> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) {
    return CANT_COMPLETE;
  }

  const user = await getCurrentUser();
  if (!canCompleteMonth(parsed.data, await progressOf(user.id))) {
    return CANT_COMPLETE;
  }
  const completed = await completeMonthForUser(user.id, parsed.data);
  if (!completed) {
    return CANT_COMPLETE;
  }

  refresh();
  return {
    ok: true,
    carriedCount: completed.carriedCount,
    carriedIncomeCount: completed.carriedIncomeCount,
    nextMonth: nextMonthKey(parsed.data),
  };
}

/** Reopens the last completed month, moving what it carried, and is still open, back. */
export async function reopenMonth(month: unknown): Promise<ReopenMonthResult> {
  const parsed = monthSchema.safeParse(month);
  if (!parsed.success) {
    return CANT_REOPEN;
  }

  const user = await getCurrentUser();
  if (!canReopenMonth(parsed.data, await progressOf(user.id))) {
    return CANT_REOPEN;
  }
  const reopened = await reopenMonthForUser(user.id, parsed.data);
  if (!reopened) {
    return CANT_REOPEN;
  }

  refresh();
  return {
    ok: true,
    returnedCount: reopened.returnedCount,
    returnedIncomeCount: reopened.returnedIncomeCount,
  };
}
