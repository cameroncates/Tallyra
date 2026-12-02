import { describe, expect, it } from "vitest";
import {
  dayOfMonthOf,
  describeMonthlySchedule,
  dueDateInMonth,
  instanceForMonth,
  isActiveInMonth,
} from "../domain/recurring-expense";

describe("isActiveInMonth", () => {
  const ongoing = { startsIn: "2026-12", endsIn: null };
  const ended = { startsIn: "2026-10", endsIn: "2026-12" };

  it("covers every month from its start while ongoing", () => {
    expect(isActiveInMonth(ongoing, "2026-11")).toBe(false);
    expect(isActiveInMonth(ongoing, "2026-12")).toBe(true);
    expect(isActiveInMonth(ongoing, "2030-06")).toBe(true);
  });

  it("stops after its last month", () => {
    expect(isActiveInMonth(ended, "2026-10")).toBe(true);
    expect(isActiveInMonth(ended, "2026-12")).toBe(true);
    expect(isActiveInMonth(ended, "2027-01")).toBe(false);
  });
});

describe("dueDateInMonth", () => {
  it.each([
    [15, "2026-12", "2026-12-15"],
    [1, "2027-01", "2027-01-01"],
    [31, "2027-02", "2027-02-28"],
    [31, "2028-02", "2028-02-29"],
    [31, "2027-04", "2027-04-30"],
    [30, "2027-03", "2027-03-30"],
  ])("day %i in %s → %s", (day, month, expected) => {
    expect(dueDateInMonth(day, month)).toBe(expected);
  });
});

describe("dayOfMonthOf", () => {
  it("reads the day from a date", () => {
    expect(dayOfMonthOf("2026-12-31")).toBe(31);
    expect(dayOfMonthOf("2026-12-01")).toBe(1);
  });
});

describe("instanceForMonth", () => {
  it("creates an unpaid month of the bill, due on its day", () => {
    expect(
      instanceForMonth(
        {
          name: "Rent",
          category: "housing",
          amountMinor: 145000,
          dayOfMonth: 31,
          note: null,
        },
        "2027-02",
      ),
    ).toEqual({
      name: "Rent",
      category: "housing",
      amountMinor: 145000,
      date: "2027-02-28",
      paidOn: null,
      note: null,
    });
  });
});

describe("describeMonthlySchedule", () => {
  it("says when the bill comes back", () => {
    expect(describeMonthlySchedule("2026-12-13", "en-US")).toBe(
      "Every month on the 13th, from December 2026.",
    );
  });

  it("explains days that shorter months don't have", () => {
    expect(describeMonthlySchedule("2027-01-31", "en-US")).toBe(
      "Every month on the 31st (or the last day of shorter months), from January 2027.",
    );
  });
});
