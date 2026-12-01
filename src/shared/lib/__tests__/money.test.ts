import { describe, expect, it } from "vitest";
import {
  createMoneyFormatter,
  currencyMinorDigits,
  parseMoneyInput,
  sumMinorUnits,
} from "../money";

describe("createMoneyFormatter", () => {
  const usd = createMoneyFormatter("USD", "en-US");

  it("formats minor units with the currency's decimals", () => {
    expect(usd.format(145000)).toBe("$1,450.00");
    expect(usd.format(9640)).toBe("$96.40");
    expect(usd.format(0)).toBe("$0.00");
  });

  it("drops zero minor units in the short format only", () => {
    expect(usd.formatShort(1260000)).toBe("$12,600");
    expect(usd.formatShort(1260050)).toBe("$12,600.50");
  });

  it("formats negative amounts", () => {
    expect(usd.format(-30000)).toBe("-$300.00");
  });

  it("respects currencies without minor units", () => {
    expect(createMoneyFormatter("JPY", "en-US").format(1500)).toBe("¥1,500");
  });

  it("follows the locale's conventions", () => {
    expect(createMoneyFormatter("EUR", "de-DE").format(123456)).toBe(
      "1.234,56\u00a0€",
    );
  });

  it("rejects amounts that are not whole minor units", () => {
    expect(() => usd.format(10.5)).toThrow(RangeError);
    expect(() => usd.formatShort(Number.NaN)).toThrow(RangeError);
  });
});

describe("currencyMinorDigits", () => {
  it.each([
    ["USD", 2],
    ["EUR", 2],
    ["JPY", 0],
    ["KWD", 3],
  ])("%s has %i minor digits", (currency, digits) => {
    expect(currencyMinorDigits(currency)).toBe(digits);
  });
});

describe("parseMoneyInput", () => {
  const US = { currency: "USD", locale: "en-US" };
  const GERMANY = { currency: "EUR", locale: "de-DE" };
  const INDIA = { currency: "INR", locale: "en-IN" };
  const JAPAN = { currency: "JPY", locale: "ja-JP" };
  const FRANCE = { currency: "EUR", locale: "fr-FR" };

  it.each([
    ["1450", US, 145000],
    ["1,450.50", US, 145050],
    ["$1,450.5", US, 145050],
    ["  96.40 ", US, 9640],
    ["0.05", US, 5],
    [".50", US, 50],
    ["12.", US, 1200],
    ["USD 1,234,567.89", US, 123456789],
    ["1.450,50", GERMANY, 145050],
    ["1450,5 €", GERMANY, 145050],
    ["12,5", GERMANY, 1250],
    ["1,45,000.75", INDIA, 14500075],
    ["1,450", JAPAN, 1450],
    ["1 450,50", FRANCE, 145050],
    ["1\u202f450,50", FRANCE, 145050],
  ])("reads %j as %s minor units", (input, context, amountMinor) => {
    expect(parseMoneyInput(input, context)).toEqual({ ok: true, amountMinor });
  });

  it("never loses a cent to floating point", () => {
    // 0.1 + 0.2 style traps: 1.15 * 100 is 114.99999999999999 in floating point.
    expect(parseMoneyInput("1.15", US)).toEqual({ ok: true, amountMinor: 115 });
    expect(parseMoneyInput("4.35", US)).toEqual({ ok: true, amountMinor: 435 });
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["-5", "not-positive"],
    ["0", "not-positive"],
    ["0.00", "not-positive"],
    ["abc", "invalid"],
    ["1.2.3", "invalid"],
    ["12a", "invalid"],
    ["1,45", "invalid"],
    ["1.005", "too-precise"],
    ["99999999999999999", "too-large"],
  ] as const)("rejects %j as %s", (input, error) => {
    expect(parseMoneyInput(input, US)).toEqual({ ok: false, error });
  });

  it("rejects a separator in the wrong place instead of guessing", () => {
    // In German "." groups thousands, so "12.50" is a typo, not 1,250 €.
    expect(parseMoneyInput("12.50", GERMANY)).toEqual({
      ok: false,
      error: "invalid",
    });
  });

  it("rejects decimals for a currency without minor units", () => {
    expect(parseMoneyInput("1450.5", JAPAN)).toEqual({
      ok: false,
      error: "too-precise",
    });
  });
});

describe("sumMinorUnits", () => {
  it("adds amounts exactly", () => {
    expect(sumMinorUnits([145000, 21235, 9640])).toBe(175875);
  });

  it("returns zero for no amounts", () => {
    expect(sumMinorUnits([])).toBe(0);
  });

  it("refuses fractional amounts and totals beyond the exact range", () => {
    expect(() => sumMinorUnits([1.5])).toThrow(RangeError);
    expect(() =>
      sumMinorUnits([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]),
    ).toThrow(RangeError);
  });
});
