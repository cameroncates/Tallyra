import { beforeEach, describe, expect, it, vi } from "vitest";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { chooseExpenseView } from "../application/expense-view-actions";
import { EXPENSE_VIEW_COOKIE } from "../domain/expense-view";

const set = vi.fn();
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

describe("chooseExpenseView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cookies).mockResolvedValue({ set } as unknown as Awaited<
      ReturnType<typeof cookies>
    >);
  });

  it("remembers a known view for about a year", async () => {
    await chooseExpenseView("compact");

    expect(set).toHaveBeenCalledWith(
      EXPENSE_VIEW_COOKIE,
      "compact",
      expect.objectContaining({
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        maxAge: 31536000,
      }),
    );
    expect(refresh).toHaveBeenCalledOnce();
  });

  it.each(["dense", "", 42, null])("ignores %j", async (value) => {
    await chooseExpenseView(value);

    expect(set).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });
});
