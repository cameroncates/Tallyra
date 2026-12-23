import { describe, expect, it } from "vitest";
import {
  groupSameExpenses,
  sameExpenseKey,
  summarizeSameExpenses,
} from "../domain/same-expenses";
import { buildExpense } from "./factories";

const identity = <Item>(item: Item) => item;

describe("sameExpenseKey", () => {
  it("ignores case, accents and extra spaces", () => {
    expect(sameExpenseKey({ name: "  Café  Rent ", category: "housing" })).toBe(
      sameExpenseKey({ name: "cafe rent", category: "housing" }),
    );
  });

  it("tells the same name under another category apart", () => {
    expect(sameExpenseKey({ name: "Father", category: "family" })).not.toBe(
      sameExpenseKey({ name: "Father", category: "health" }),
    );
  });
});

describe("groupSameExpenses", () => {
  it("leaves a list with no repeats as single entries, in order", () => {
    const gym = buildExpense({ name: "Gym", category: "fitness" });
    const rent = buildExpense({ name: "Rent", category: "housing" });

    expect(groupSameExpenses([gym, rent], identity)).toEqual([
      { kind: "single", key: sameExpenseKey(gym), item: gym },
      { kind: "single", key: sameExpenseKey(rent), item: rent },
    ]);
  });

  it("folds repeats into one group where the first one was", () => {
    const first = buildExpense({ name: "Father", category: "family" });
    const gas = buildExpense({ name: "Gas", category: "utilities" });
    const second = buildExpense({ name: "father ", category: "family" });
    const third = buildExpense({ name: "Father", category: "family" });

    const entries = groupSameExpenses([first, gas, second, third], identity);

    expect(entries).toEqual([
      {
        kind: "group",
        key: sameExpenseKey(first),
        items: [first, second, third],
      },
      { kind: "single", key: sameExpenseKey(gas), item: gas },
    ]);
  });

  it("keeps the same name under different categories apart", () => {
    const support = buildExpense({ name: "Father", category: "family" });
    const doctor = buildExpense({ name: "Father", category: "health" });

    expect(
      groupSameExpenses([support, doctor], identity).map((entry) => entry.kind),
    ).toEqual(["single", "single"]);
  });

  it("reads the expense out of whatever the list holds", () => {
    const rows = [
      { expense: buildExpense({ name: "Anum", category: "family" }) },
      { expense: buildExpense({ name: "Anum", category: "family" }) },
    ];

    const [entry] = groupSameExpenses(rows, (row) => row.expense);

    expect(entry).toMatchObject({ kind: "group", items: rows });
  });
});

describe("summarizeSameExpenses", () => {
  it("adds the amounts exactly and spans the dates, whatever their order", () => {
    const summary = summarizeSameExpenses([
      buildExpense({ amountMinor: 20_000_000, date: "2026-12-23" }),
      buildExpense({ amountMinor: 20_055_000, date: "2026-12-02" }),
      buildExpense({ amountMinor: 30_000_000, date: "2026-12-23" }),
    ]);

    expect(summary).toEqual({
      totalMinor: 70_055_000,
      firstDate: "2026-12-02",
      lastDate: "2026-12-23",
    });
  });
});
