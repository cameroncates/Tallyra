import { describe, expect, it } from "vitest";
import { firstSearchParam } from "../search-params";

describe("firstSearchParam", () => {
  it("returns a single value as is", () => {
    expect(firstSearchParam("a")).toBe("a");
  });

  it("returns the first of repeated values", () => {
    expect(firstSearchParam(["a", "b"])).toBe("a");
  });

  it("returns undefined when the parameter is missing", () => {
    expect(firstSearchParam(undefined)).toBeUndefined();
    expect(firstSearchParam([])).toBeUndefined();
  });
});
