import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import type { CalendarDate } from "@/shared/lib/date";
import { lastDayOfMonth, type MonthKey } from "@/shared/lib/month";
import { listLoanPeople, listLoansLentBy } from "../data/loan-repository";
import { lendingMonth, type LendingMonth } from "../domain/lending-month";

/** The signed-in person's lending for one month, as its Lent card shows it. */
export async function getLendingMonth(
  month: MonthKey,
  today: CalendarDate,
): Promise<LendingMonth> {
  const user = await getCurrentUser();
  const loans = await listLoansLentBy(user.id, lastDayOfMonth(month));
  return lendingMonth(loans, month, today);
}

/** People the signed-in person has lent to before, offered when adding a loan. */
export async function getLoanPeople(): Promise<string[]> {
  const user = await getCurrentUser();
  return listLoanPeople(user.id);
}
