import { describe, expect, it } from "vitest";
import {
  matchExpenseSuggestions,
  normalizeName,
  toExpenseSuggestions,
  type ExpenseSuggestion,
} from "../domain/expense-suggestions";

function suggestion(
  name: string,
  overrides: Partial<ExpenseSuggestion> = {},
): ExpenseSuggestion {
  return {
    name,
    category: "other",
    amountMinor: 1000,
    lastUsedOn: "2026-12-01",
    ...overrides,
  };
}

const names = (list: ExpenseSuggestion[]) => list.map((item) => item.name);

describe("normalizeName", () => {
  it("ignores case, accents and extra spaces", () => {
    expect(normalizeName("  Café   Nero ")).toBe("cafe nero");
  });
});

describe("toExpenseSuggestions", () => {
  it("keeps the most recent use of each name", () => {
    expect(
      toExpenseSuggestions([
        suggestion("Electricity", {
          amountMinor: 9640,
          lastUsedOn: "2026-12-12",
        }),
        suggestion("Groceries", { lastUsedOn: "2026-12-05" }),
        suggestion("electricity ", {
          amountMinor: 8800,
          lastUsedOn: "2026-11-12",
        }),
      ]),
    ).toEqual([
      suggestion("Electricity", {
        amountMinor: 9640,
        lastUsedOn: "2026-12-12",
      }),
      suggestion("Groceries", { lastUsedOn: "2026-12-05" }),
    ]);
  });

  it("skips blank names and stops at the limit", () => {
    expect(
      names(
        toExpenseSuggestions(
          [suggestion(" "), suggestion("A"), suggestion("B"), suggestion("C")],
          2,
        ),
      ),
    ).toEqual(["A", "B"]);
  });
});

describe("matchExpenseSuggestions", () => {
  const known = [
    suggestion("Home electricity"),
    suggestion("Electricity"),
    suggestion("Rent"),
    suggestion("Café Nero"),
    suggestion("Car loan"),
  ];

  it("puts names starting with the text first, then word matches", () => {
    expect(names(matchExpenseSuggestions(known, "ele"))).toEqual([
      "Electricity",
      "Home electricity",
    ]);
  });

  it("ignores case and accents", () => {
    expect(names(matchExpenseSuggestions(known, "CAFE"))).toEqual([
      "Café Nero",
    ]);
  });

  it("offers nothing for an empty box or no match", () => {
    expect(matchExpenseSuggestions(known, "  ")).toEqual([]);
    expect(matchExpenseSuggestions(known, "zzz")).toEqual([]);
  });

  it("still offers an exact match, so its details can be filled in", () => {
    expect(names(matchExpenseSuggestions(known, "rent"))).toEqual(["Rent"]);
  });

  it("returns at most the limit", () => {
    const many = Array.from({ length: 10 }, (_, index) =>
      suggestion(`Bill ${index}`),
    );
    expect(matchExpenseSuggestions(many, "bill")).toHaveLength(6);
  });
});
