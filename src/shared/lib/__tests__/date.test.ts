import { describe, expect, it } from "vitest";
import { createDateFormatter, toCalendarDate, toUtcDate } from "../date";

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

describe("calendar date conversion", () => {
  it("round-trips through a UTC-midnight Date", () => {
    expect(toUtcDate("2026-02-28").toISOString()).toBe(
      "2026-02-28T00:00:00.000Z",
    );
    expect(toCalendarDate(toUtcDate("2026-02-28"))).toBe("2026-02-28");
  });
});
