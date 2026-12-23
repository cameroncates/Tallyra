import { describe, expect, it } from "vitest";
import { incomeForMonth, incomeStatus } from "../domain/income";

describe("incomeForMonth", () => {
  const salary = {
    name: "Salary",
    amountMinor: 90000000,
    dayOfMonth: 31,
    note: "Net",
  };

  it("is expected on its day of the month, not received yet", () => {
    expect(incomeForMonth(salary, "2027-01")).toEqual({
      name: "Salary",
      amountMinor: 90000000,
      date: "2027-01-31",
      receivedOn: null,
      note: "Net",
    });
  });

  it("falls on the last day of a shorter month", () => {
    expect(incomeForMonth(salary, "2027-02").date).toBe("2027-02-28");
  });
});

describe("incomeStatus", () => {
  const TODAY = "2026-12-23";

  it("counts down to the day it's expected", () => {
    expect(
      incomeStatus({ date: "2026-12-28", receivedOn: null }, TODAY),
    ).toEqual({ kind: "expected", daysLeft: 5 });
    expect(incomeStatus({ date: TODAY, receivedOn: null }, TODAY)).toEqual({
      kind: "expected",
      daysLeft: 0,
    });
  });

  it("is late once the day has passed without it", () => {
    expect(
      incomeStatus({ date: "2026-12-20", receivedOn: null }, TODAY),
    ).toEqual({ kind: "late" });
  });

  it("mentions the day it came only when that wasn't the expected day", () => {
    expect(
      incomeStatus({ date: "2026-12-01", receivedOn: "2026-12-01" }, TODAY),
    ).toEqual({ kind: "received", receivedOn: null });
    expect(
      incomeStatus({ date: "2026-12-14", receivedOn: "2026-12-15" }, TODAY),
    ).toEqual({ kind: "received", receivedOn: "2026-12-15" });
  });
});
