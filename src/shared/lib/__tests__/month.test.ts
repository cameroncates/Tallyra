import { describe, expect, it } from "vitest";
import {
  currentMonthKey,
  formatMonthLabel,
  toMonthKey,
  yearPage,
  parseMonthKey,
  firstDayOfMonth,
  monthKeyOf,
  nextMonthKey,
  isMonthKey,
  previousMonthKey,
} from "../month";

describe("parseMonthKey", () => {
  it("parses a valid month key", () => {
    expect(parseMonthKey("2026-12")).toEqual({ year: 2026, month: 12 });
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-12", "2026/12", ""])(
    "rejects %j",
    (monthKey) => {
      expect(() => parseMonthKey(monthKey)).toThrow(RangeError);
    },
  );
});

describe("currentMonthKey", () => {
  it("uses the given time zone at a month boundary", () => {
    const newYearUtc = new Date("2027-01-01T02:00:00Z");

    expect(currentMonthKey(newYearUtc, "UTC")).toBe("2027-01");
    expect(currentMonthKey(newYearUtc, "America/New_York")).toBe("2026-12");
  });
});

describe("previousMonthKey", () => {
  it("steps back one month", () => {
    expect(previousMonthKey("2026-12")).toBe("2026-11");
  });

  it("wraps into the previous year", () => {
    expect(previousMonthKey("2027-01")).toBe("2026-12");
  });
});

describe("formatMonthLabel", () => {
  it("formats month and year", () => {
    expect(formatMonthLabel("2026-12", "en-US")).toBe("December 2026");
  });

  it("formats the month alone", () => {
    expect(formatMonthLabel("2026-11", "en-US", "monthOnly")).toBe("November");
  });
});

describe("nextMonthKey", () => {
  it("moves to the following month", () => {
    expect(nextMonthKey("2026-07")).toBe("2026-08");
  });

  it("rolls over into the next year", () => {
    expect(nextMonthKey("2026-12")).toBe("2027-01");
  });
});

describe("firstDayOfMonth", () => {
  it("returns the first calendar day", () => {
    expect(firstDayOfMonth("2026-02")).toBe("2026-02-01");
  });

  it("rejects an invalid month", () => {
    expect(() => firstDayOfMonth("2026-13")).toThrow(RangeError);
  });
});

describe("monthKeyOf", () => {
  it("returns the month a date falls in", () => {
    expect(monthKeyOf("2026-12-31")).toBe("2026-12");
  });
});

describe("isMonthKey", () => {
  it.each(["2026-01", "2026-12"])("accepts %s", (value) => {
    expect(isMonthKey(value)).toBe(true);
  });

  it.each(["2026-13", "2026-1", "26-01", "", undefined, 202601])(
    "rejects %j",
    (value) => {
      expect(isMonthKey(value)).toBe(false);
    },
  );
});

describe("month and year picking helpers", () => {
  it("builds a month key", () => {
    expect(toMonthKey(2025, 1)).toBe("2025-01");
  });

  it("formats a short month name", () => {
    expect(formatMonthLabel("2025-01", "en-US", "short")).toBe("Jan");
  });

  it("groups years in pages of twelve that contain the year", () => {
    expect(yearPage(2026)).toEqual([
      2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027,
    ]);
    expect(yearPage(2028)[0]).toBe(2028);
  });
});
