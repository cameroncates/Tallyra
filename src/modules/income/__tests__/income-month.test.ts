import { describe, expect, it } from "vitest";
import {
  hasIncome,
  incomeMonth,
  monthBalanceMinor,
  partitionIncome,
} from "../domain/income-month";
import { buildIncome } from "./factories";

const SALARY = buildIncome({ name: "Salary", amountMinor: 90000000 });
const FREELANCE = buildIncome({
  name: "Freelance project",
  amountMinor: 12000000,
  date: "2026-12-14",
  receivedOn: "2026-12-15",
});
const RENT_IN = buildIncome({
  name: "Flat rent from tenant",
  amountMinor: 4500000,
  date: "2026-12-28",
  receivedOn: null,
});

describe("incomeMonth", () => {
  it("adds up what came in and what's still expected, exactly", () => {
    const month = incomeMonth([RENT_IN, SALARY, FREELANCE]);

    expect(month.receivedMinor).toBe(102000000);
    expect(month.expectedMinor).toBe(4500000);
    expect(month.totalMinor).toBe(106500000);
    expect(month.totalMinor).toBe(month.receivedMinor + month.expectedMinor);
  });

  it("lists entries soonest first, same-day ones by name", () => {
    const bonus = buildIncome({ name: "Bonus", date: "2026-12-01" });
    const month = incomeMonth([RENT_IN, SALARY, FREELANCE, bonus]);

    expect(month.incomes.map((income) => income.name)).toEqual([
      "Bonus",
      "Salary",
      "Freelance project",
      "Flat rent from tenant",
    ]);
  });

  it("knows when a month has no income at all", () => {
    expect(hasIncome(incomeMonth([]))).toBe(false);
    expect(hasIncome(incomeMonth([RENT_IN]))).toBe(true);
  });
});

describe("partitionIncome", () => {
  it("splits what's still expected from what came in", () => {
    const { expected, received } = partitionIncome(
      incomeMonth([RENT_IN, SALARY, FREELANCE]),
    );

    expect(expected).toEqual([RENT_IN]);
    expect(received).toEqual([SALARY, FREELANCE]);
  });
});

describe("monthBalanceMinor", () => {
  const month = incomeMonth([SALARY, FREELANCE, RENT_IN]);

  it("weighs all the month's income, expected too, against all its bills", () => {
    expect(monthBalanceMinor(month, 90000000)).toBe(16500000);
  });

  it("goes below zero when the bills come to more", () => {
    expect(monthBalanceMinor(month, 120000000)).toBe(-13500000);
  });
});
