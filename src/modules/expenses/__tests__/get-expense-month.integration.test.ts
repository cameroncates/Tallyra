import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/modules/auth/application/current-user";
import { buildCurrentUser } from "@/modules/auth/__tests__/factories";
import { createTestUser, resetDatabase } from "@/test/integration/database";
import { getExpenseMonth } from "../application/get-expense-month";
import { createExpense } from "../data/expense-repository";
import { buildNewExpense } from "./factories";

// The session comes from a cookie in real requests; here the signed-in user is set directly.
vi.mock("@/modules/auth/application/current-user", () => ({
  getCurrentUser: vi.fn(),
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);

describe("getExpenseMonth", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("returns the signed-in person's month in their currency", async () => {
    const user = await createTestUser({ currency: "EUR" });
    getCurrentUserMock.mockResolvedValue(
      buildCurrentUser({ id: user.id, currency: "EUR" }),
    );
    const rent = await createExpense(
      user.id,
      buildNewExpense({ name: "Rent", date: "2026-12-01" }),
    );
    await createExpense(
      user.id,
      buildNewExpense({ name: "Last month", date: "2026-11-30" }),
    );

    expect(await getExpenseMonth("2026-12")).toEqual({
      month: "2026-12",
      currency: "EUR",
      expenses: [rent],
    });
  });

  it("only ever reads the signed-in person's expenses", async () => {
    const signedIn = await createTestUser();
    const someoneElse = await createTestUser();
    getCurrentUserMock.mockResolvedValue(buildCurrentUser({ id: signedIn.id }));
    await createExpense(someoneElse.id, buildNewExpense());

    const { expenses } = await getExpenseMonth("2026-12");

    expect(expenses).toEqual([]);
  });
});
