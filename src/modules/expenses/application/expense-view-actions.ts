"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import {
  EXPENSE_VIEW_COOKIE,
  EXPENSE_VIEW_COOKIE_MAX_AGE_SECONDS,
  EXPENSE_VIEWS,
  type ExpenseView,
} from "../domain/expense-view";

/**
 * Remembers how this device shows the month's expenses. Only a known view is saved,
 * so the cookie can never hold anything else.
 */
export async function chooseExpenseView(view: unknown): Promise<void> {
  if (!EXPENSE_VIEWS.includes(view as ExpenseView)) {
    return;
  }

  (await cookies()).set(EXPENSE_VIEW_COOKIE, view as ExpenseView, {
    path: "/",
    maxAge: EXPENSE_VIEW_COOKIE_MAX_AGE_SECONDS,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  refresh();
}
