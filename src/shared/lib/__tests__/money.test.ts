import { describe, expect, it } from "vitest";
import { createMoneyFormatter } from "../money";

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
