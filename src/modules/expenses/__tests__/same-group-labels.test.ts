import { describe, expect, it } from "vitest";
import { createDateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter } from "@/shared/lib/money";
import { formatSameGroup, sameGroupEntriesKey } from "../ui/same-group-labels";
import { buildExpense } from "./factories";

describe("sameGroupEntriesKey", () => {
  it("names the same entries the same way, whatever their order", () => {
    const first = buildExpense();
    const second = buildExpense();

    expect(sameGroupEntriesKey([first, second])).toBe(
      sameGroupEntriesKey([second, first]),
    );
    expect(sameGroupEntriesKey([first])).not.toBe(
      sameGroupEntriesKey([first, second]),
    );
  });
});

describe("formatSameGroup", () => {
  it("shows the exact total and the dates the entries span", () => {
    const labels = formatSameGroup(
      [
        buildExpense({ amountMinor: 30_000_000, date: "2026-12-23" }),
        buildExpense({ amountMinor: 20_055_050, date: "2026-12-02" }),
      ],
      createMoneyFormatter("USD", "en-US"),
      createDateFormatter("en-US"),
    );

    expect(labels.amountLabel).toBe("$500,550.50");
    expect(labels.rangeLabel).toMatch(/^Dec 2\s–\s23$/);
  });
});
