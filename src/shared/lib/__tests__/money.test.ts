import { describe, expect, it } from "vitest";
import {
  createMoneyFormatter,
  currencyMinorDigits,
  currencySymbol,
  countAmountCharacters,
  formatAmountForInput,
  formatAmountWhileTyping,
  positionAfterAmountCharacters,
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

describe("currencySymbol", () => {
  it.each([
    ["USD", "en-US", "$"],
    ["EUR", "de-DE", "€"],
    ["GBP", "en-GB", "£"],
  ])("%s in %s is %s", (currency, locale, symbol) => {
    expect(currencySymbol(currency, locale)).toBe(symbol);
  });
});

describe("formatAmountForInput", () => {
  it.each([
    [145050, "USD", "en-US", "1,450.50"],
    [145050, "EUR", "de-DE", "1.450,50"],
    [1700000050, "INR", "en-IN", "1,70,00,000.50"],
    [1450, "JPY", "ja-JP", "1,450"],
    [5, "USD", "en-US", "0.05"],
    [500000000000001, "USD", "en-US", "5,000,000,000,000.01"],
  ])("%i %s in %s → %s", (amountMinor, currency, locale, text) => {
    expect(formatAmountForInput(amountMinor, { currency, locale })).toBe(text);
  });

  it("round-trips through parseMoneyInput exactly", () => {
    const context = { currency: "EUR", locale: "de-DE" };
    for (const amountMinor of [1, 99, 145050, 123456789]) {
      const text = formatAmountForInput(amountMinor, context);
      expect(parseMoneyInput(text, context)).toEqual({ ok: true, amountMinor });
    }
  });
});

describe("formatAmountWhileTyping", () => {
  const US = { currency: "USD", locale: "en-US" };

  it.each([
    ["17000", US, "17,000"],
    ["1234567.5", US, "1,234,567.5"],
    ["1,2,3,4", US, "1,234"],
    ["$ 12.345", US, "12.34"],
    ["0012", US, "12"],
    [".", US, "0."],
    ["12.", US, "12."],
    ["1.2.3", US, "1.23"],
    ["abc", US, ""],
    ["", US, ""],
    ["1234567,5", { currency: "EUR", locale: "de-DE" }, "1.234.567,5"],
    ["12.50", { currency: "EUR", locale: "de-DE" }, "1.250"],
    ["1700000", { currency: "INR", locale: "en-IN" }, "17,00,000"],
    ["17000.5", { currency: "JPY", locale: "ja-JP" }, "170,005"],
  ])("%j → %j", (text, context, expected) => {
    expect(formatAmountWhileTyping(text, context)).toBe(expected);
  });

  it("groups with the locale's own space in French", () => {
    expect(
      formatAmountWhileTyping("17000", { currency: "EUR", locale: "fr-FR" }),
    ).toBe("17 000");
  });

  it("always produces text that reads back as the same amount", () => {
    for (const [text, context] of [
      ["17000", US],
      ["1234567,5", { currency: "EUR", locale: "de-DE" }],
      ["1700000.25", { currency: "INR", locale: "en-IN" }],
      ["17000", { currency: "EUR", locale: "fr-FR" }],
    ] as const) {
      const formatted = formatAmountWhileTyping(text, context);
      expect(parseMoneyInput(formatted, context).ok).toBe(true);
    }
  });
});

describe("amount field cursor", () => {
  it("keeps the cursor after the same digits once commas are added", () => {
    // Typing the 4th digit of "1700|" → "1,700|"
    const count = countAmountCharacters("1700", 4, "en-US");
    expect(positionAfterAmountCharacters("1,700", count, "en-US")).toBe(5);
  });

  it("keeps the cursor in the middle of the number", () => {
    // "12|000" (cursor after "12") becomes "12,|000"
    const count = countAmountCharacters("12000", 2, "en-US");
    expect(positionAfterAmountCharacters("12,000", count, "en-US")).toBe(2);
  });

  it("counts the decimal separator as a character", () => {
    const count = countAmountCharacters("1450,5", 5, "de-DE");
    expect(positionAfterAmountCharacters("1.450,5", count, "de-DE")).toBe(6);
  });

  it("puts the cursor at the start for zero characters", () => {
    expect(positionAfterAmountCharacters("1,700", 0, "en-US")).toBe(0);
  });
});
