import "server-only";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { listRecentExpensesForSuggestions } from "../data/expense-repository";
import {
  toExpenseSuggestions,
  type ExpenseSuggestion,
} from "../domain/expense-suggestions";

/** Names the signed-in person has used before, each with its latest category and amount. */
export async function getExpenseSuggestions(): Promise<ExpenseSuggestion[]> {
  const user = await getCurrentUser();
  return toExpenseSuggestions(await listRecentExpensesForSuggestions(user.id));
}
