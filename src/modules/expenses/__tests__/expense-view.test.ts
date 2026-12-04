import { describe, expect, it } from "vitest";
import { parseExpenseView } from "../domain/expense-view";

describe("parseExpenseView", () => {
  it.each(["comfortable", "compact"] as const)("accepts %s", (view) => {
    expect(parseExpenseView(view)).toBe(view);
  });

  it.each(["dense", "", undefined, null, ["compact"]])(
    "falls back to comfortable for %j",
    (value) => {
      expect(parseExpenseView(value)).toBe("comfortable");
    },
  );
});
