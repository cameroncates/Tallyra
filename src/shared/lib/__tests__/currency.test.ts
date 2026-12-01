import { describe, expect, it } from "vitest";
import {
  CURRENCY_BY_REGION,
  REGIONS_BY_CURRENCY,
} from "@/shared/config/region-currencies";
import {
  currencyForRegion,
  detectCurrency,
  isSupportedCurrency,
  regionsFromAcceptLanguage,
} from "../currency";

describe("region currency table", () => {
  it("only maps to currencies the runtime can format", () => {
    for (const currency of new Set(CURRENCY_BY_REGION.values())) {
      expect(isSupportedCurrency(currency), currency).toBe(true);
    }
  });

  it("lists every region once, as a two-letter code", () => {
    const regions = Object.values(REGIONS_BY_CURRENCY).flat();

    expect(new Set(regions).size).toBe(regions.length);
    expect(regions.every((region) => /^[A-Z]{2}$/.test(region))).toBe(true);
  });
});

describe("currencyForRegion", () => {
  it.each([
    ["US", "USD"],
    ["pk", "PKR"],
    ["DE", "EUR"],
    ["GB", "GBP"],
    ["IN", "INR"],
    ["JP", "JPY"],
  ])("%s uses %s", (region, currency) => {
    expect(currencyForRegion(region)).toBe(currency);
  });

  it("returns nothing for an unknown region", () => {
    expect(currencyForRegion("ZZ")).toBeUndefined();
  });
});

describe("regionsFromAcceptLanguage", () => {
  it("returns regions in preference order", () => {
    expect(
      regionsFromAcceptLanguage("fr;q=0.5, en-PK, de-DE;q=0.8, en-GB;q=0.9"),
    ).toEqual(["PK", "GB", "DE"]);
  });

  it("skips languages without a region, numeric regions and rejected entries", () => {
    expect(regionsFromAcceptLanguage("en, es-419, it-IT;q=0, *")).toEqual([]);
  });

  it("ignores malformed tags", () => {
    expect(regionsFromAcceptLanguage("not a tag!!, en-CA")).toEqual(["CA"]);
  });
});

describe("detectCurrency", () => {
  it("prefers the geo-IP country", () => {
    expect(
      detectCurrency({ countryCode: "PK", acceptLanguage: "en-US,en;q=0.9" }),
    ).toBe("PKR");
  });

  it("falls back to the browser's language region", () => {
    expect(
      detectCurrency({ countryCode: null, acceptLanguage: "de-AT,de;q=0.9" }),
    ).toBe("EUR");
  });

  it("skips an unknown country and keeps looking", () => {
    expect(detectCurrency({ countryCode: "XX", acceptLanguage: "en-AU" })).toBe(
      "AUD",
    );
  });

  it("uses the app default when nothing is known", () => {
    expect(detectCurrency({ acceptLanguage: "en" })).toBe("USD");
    expect(detectCurrency({})).toBe("USD");
  });
});
