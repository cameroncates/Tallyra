import { describe, expect, it } from "vitest";
import { toIncomeSuggestions } from "../domain/income-suggestions";

describe("toIncomeSuggestions", () => {
  it("keeps the latest amount for each name, ignoring case and accents", () => {
    expect(
      toIncomeSuggestions([
        { name: "Salary", amountMinor: 95000000 },
        { name: "Freelance", amountMinor: 12000000 },
        { name: "salary ", amountMinor: 90000000 },
        { name: "Fréelance", amountMinor: 8000000 },
      ]),
    ).toEqual([
      { name: "Salary", amountMinor: 95000000 },
      { name: "Freelance", amountMinor: 12000000 },
    ]);
  });

  it("offers only a few", () => {
    const many = ["A", "B", "C", "D", "E"].map((name) => ({
      name,
      amountMinor: 100,
    }));
    expect(toIncomeSuggestions(many)).toHaveLength(4);
  });
});
