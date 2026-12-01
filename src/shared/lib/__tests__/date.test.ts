import { describe, expect, it } from "vitest";
import { createDateFormatter } from "../date";

describe("createDateFormatter", () => {
  const dates = createDateFormatter("en-US");

  it("formats a calendar date briefly", () => {
    expect(dates.formatShort("2026-12-01")).toBe("Dec 1");
  });

  it("never shifts the day, whatever the machine's time zone", () => {
    expect(dates.formatShort("2026-01-31")).toBe("Jan 31");
  });

  it("rejects malformed dates", () => {
    expect(() => dates.formatShort("2026-12-1")).toThrow(RangeError);
  });
});
