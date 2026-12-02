import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import { getExpenseSuggestions } from "../application/get-expense-suggestions";
import { deleteExpense } from "../data/expense-deletion-repository";
import { createExpense } from "../data/expense-repository";
import { buildNewExpense } from "./factories";

vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);

describe("getExpenseSuggestions", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("offers each name once, with its latest category and amount, newest first", async () => {
    const user = await createTestUser();
    getCurrentUserMock.mockResolvedValue(buildCurrentUser({ id: user.id }));
    await createExpense(
      user.id,
      buildNewExpense({
        name: "Electricity",
        category: "utilities",
        amountMinor: 8800,
        date: "2026-11-12",
      }),
    );
    await createExpense(
      user.id,
      buildNewExpense({
        name: "electricity",
        category: "utilities",
        amountMinor: 9640,
        date: "2026-12-12",
      }),
    );
    await createExpense(
      user.id,
      buildNewExpense({ name: "Groceries", date: "2026-12-01" }),
    );

    expect(await getExpenseSuggestions()).toEqual([
      {
        name: "electricity",
        category: "utilities",
        amountMinor: 9640,
        lastUsedOn: "2026-12-12",
      },
      {
        name: "Groceries",
        category: "groceries",
        amountMinor: 21235,
        lastUsedOn: "2026-12-01",
      },
    ]);
  });

  it("leaves out deleted expenses and other people's", async () => {
    const user = await createTestUser();
    const someoneElse = await createTestUser();
    getCurrentUserMock.mockResolvedValue(buildCurrentUser({ id: user.id }));
    const deleted = await createExpense(
      user.id,
      buildNewExpense({ name: "Typo" }),
    );
    await deleteExpense(user.id, deleted.id, "thisMonth");
    await createExpense(someoneElse.id, buildNewExpense({ name: "Theirs" }));

    expect(await getExpenseSuggestions()).toEqual([]);
  });
});
