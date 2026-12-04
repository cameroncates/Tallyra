import { describe, expect, it } from "vitest";
import { formatCount } from "../count";

describe("formatCount", () => {
  it.each([
    [0, "0 expenses"],
    [1, "1 expense"],
    [3, "3 expenses"],
  ])("formats %i as %j", (count, expected) => {
    expect(formatCount(count, "expense", "expenses")).toBe(expected);
  });
});
