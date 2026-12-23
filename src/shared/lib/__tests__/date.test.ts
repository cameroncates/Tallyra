import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  calendarWeeks,
  createDateFormatter,
  dayOfWeek,
  daysBetween,
  firstDayOfWeek,
  formatOrdinalDay,
  currentCalendarDate,
  isCalendarDate,
  toCalendarDate,
  toUtcDate,
} from "../date";

describe("createDateFormatter", () => {
  const dates = createDateFormatter("en-US");

  it("formats a calendar date briefly", () => {
    expect(dates.formatShort("2026-12-01")).toBe("Dec 1");
  });

  it("never shifts the day, whatever the machine's time zone", () => {
    expect(dates.formatShort("2026-01-31")).toBe("Jan 31");
  });

  it("formats a range in one month without repeating the month", () => {
    // Intl puts thin spaces around the dash.
    expect(dates.formatShortRange("2026-12-02", "2026-12-23")).toBe(
      "Dec 2\u2009\u2013\u200923",
    );
    expect(dates.formatShortRange("2026-12-23", "2026-12-23")).toBe("Dec 23");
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

describe("currentCalendarDate", () => {
  const instant = new Date("2026-12-01T02:30:00Z");

  it("uses the person's time zone, not the server's", () => {
    expect(currentCalendarDate(instant, "UTC")).toBe("2026-12-01");
    expect(currentCalendarDate(instant, "America/New_York")).toBe("2026-11-30");
    expect(currentCalendarDate(instant, "Asia/Karachi")).toBe("2026-12-01");
  });
});

describe("isCalendarDate", () => {
  it.each(["2026-12-01", "2028-02-29"])("accepts %s", (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each(["2026-02-30", "2027-02-29", "2026-13-01", "2026-1-01", "", null])(
    "rejects %j",
    (value) => {
      expect(isCalendarDate(value)).toBe(false);
    },
  );
});

describe("daysBetween", () => {
  it("counts whole days either way, across months and years", () => {
    expect(daysBetween("2026-12-04", "2026-12-18")).toBe(14);
    expect(daysBetween("2026-12-04", "2026-12-04")).toBe(0);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-12-04", "2026-12-02")).toBe(-2);
  });
});

describe("calendar helpers", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("knows the ISO weekday", () => {
    expect(dayOfWeek("2026-12-14")).toBe(1); // Monday
    expect(dayOfWeek("2026-12-13")).toBe(7); // Sunday
  });

  it("lays out six weeks starting on Monday", () => {
    const weeks = calendarWeeks("2026-12-01", 1);
    expect(weeks).toHaveLength(6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0]?.[0]).toBe("2026-11-30"); // Dec 1, 2026 is a Tuesday
    expect(weeks[5]?.[6]).toBe("2027-01-10");
  });

  it("lays out six weeks starting on Sunday", () => {
    expect(calendarWeeks("2026-12-01", 7)[0]?.[0]).toBe("2026-11-29");
  });

  it("starts a month that begins on the first weekday without leading days", () => {
    expect(calendarWeeks("2027-02-01", 1)[0]?.[0]).toBe("2027-02-01");
  });

  it.each([
    ["en-US", 7],
    ["en-GB", 1],
    ["de-DE", 1],
  ])("weeks in %s start on day %i", (locale, day) => {
    expect(firstDayOfWeek(locale)).toBe(day);
  });
});

describe("createDateFormatter", () => {
  const dates = createDateFormatter("en-US");

  it("formats dates for fields and screen readers", () => {
    expect(dates.formatMedium("2026-12-13")).toBe("Dec 13, 2026");
    expect(dates.formatLong("2026-12-13")).toBe("Sunday, December 13, 2026");
    expect(dates.formatDay("2026-12-13")).toBe("13");
  });

  it("lists weekdays from the requested first day", () => {
    expect(dates.weekdayNames(7).map((name) => name.short)).toEqual([
      "Sun",
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
    ]);
    expect(dates.weekdayNames(1)[0]).toEqual({ short: "Mon", long: "Monday" });
  });
});

describe("addMonths", () => {
  it.each([
    ["2026-12-13", 1, "2027-01-13"],
    ["2026-01-31", 1, "2026-02-28"],
    ["2028-01-31", 1, "2028-02-29"],
    ["2026-03-31", -1, "2026-02-28"],
    ["2026-12-13", -12, "2025-12-13"],
  ])("%s + %i month(s) → %s", (date, months, expected) => {
    expect(addMonths(date, months)).toBe(expected);
  });
});

describe("formatOrdinalDay", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [31, "31st"],
  ])("%i → %s", (day, expected) => {
    expect(formatOrdinalDay(day)).toBe(expected);
  });
});
