import { describe, expect, it } from "vitest";
import { createDateFormatter } from "@/shared/lib/date";
import { incomeStatusLabel, incomeStatusLine } from "../ui/income-status";
import { buildIncome } from "./factories";

const dates = createDateFormatter("en-US");
const TODAY = "2026-12-23";

describe("incomeStatusLabel", () => {
  it.each([
    [{ kind: "received", receivedOn: null } as const, "Received"],
    [
      { kind: "received", receivedOn: "2026-12-15" } as const,
      "Received Dec 15",
    ],
    [{ kind: "expected", daysLeft: 0 } as const, "Expected today"],
    [{ kind: "expected", daysLeft: 1 } as const, "Expected tomorrow"],
    [{ kind: "expected", daysLeft: 5 } as const, "Expected in 5 days"],
    [{ kind: "late" } as const, "Late"],
  ])("%j reads %s", (status, label) => {
    expect(incomeStatusLabel(status, dates)).toBe(label);
  });
});

describe("incomeStatusLine", () => {
  it("names the day it came in, not the day it was expected", () => {
    expect(
      incomeStatusLine(
        buildIncome({ date: "2026-12-14", receivedOn: "2026-12-15" }),
        TODAY,
        dates,
      ),
    ).toEqual({ text: "Received Dec 15", late: false });
  });

  it("flags income that's late, and names the day otherwise expected", () => {
    expect(
      incomeStatusLine(
        buildIncome({ date: "2026-12-20", receivedOn: null }),
        TODAY,
        dates,
      ),
    ).toEqual({ text: "Late · Dec 20", late: true });
    expect(
      incomeStatusLine(
        buildIncome({ date: "2026-12-28", receivedOn: null }),
        TODAY,
        dates,
      ),
    ).toEqual({ text: "Expected Dec 28", late: false });
  });
});
