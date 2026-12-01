import { DEFAULT_CURRENCY } from "@/shared/config/locale";
import { CURRENCY_BY_REGION } from "@/shared/config/region-currencies";

const SUPPORTED_CURRENCIES: ReadonlySet<string> = new Set(
  Intl.supportedValuesOf("currency"),
);

/** Whether `code` is an ISO 4217 currency this runtime can format. */
export function isSupportedCurrency(code: string): boolean {
  return SUPPORTED_CURRENCIES.has(code);
}

export function currencyForRegion(region: string): string | undefined {
  const currency = CURRENCY_BY_REGION.get(region.toUpperCase());
  return currency && isSupportedCurrency(currency) ? currency : undefined;
}

/** Regions named in an Accept-Language header, most preferred first ("en-PK,en;q=0.9" → ["PK"]). */
export function regionsFromAcceptLanguage(header: string): string[] {
  return header
    .split(",")
    .map((entry) => {
      const [tag = "", ...params] = entry.trim().split(";");
      const qualityParam = params.find((param) =>
        param.trim().startsWith("q="),
      );
      const quality = qualityParam ? Number(qualityParam.trim().slice(2)) : 1;
      return { tag, quality: Number.isFinite(quality) ? quality : 0 };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .flatMap(({ tag }) => {
      try {
        const region = new Intl.Locale(tag).region;
        // Numeric regions like "419" (Latin America) don't map to one currency.
        return region && /^[A-Z]{2}$/.test(region) ? [region] : [];
      } catch {
        return [];
      }
    });
}

interface CurrencySignals {
  /** Country from the hosting platform's geo-IP header, e.g. Vercel's `x-vercel-ip-country`. */
  countryCode?: string | null;
  acceptLanguage?: string | null;
}

/**
 * A sensible default currency for a new user: where they are (geo-IP) first,
 * then the regions in their browser languages, then the app default.
 */
export function detectCurrency({
  countryCode,
  acceptLanguage,
}: CurrencySignals): string {
  const regions = [
    ...(countryCode ? [countryCode] : []),
    ...(acceptLanguage ? regionsFromAcceptLanguage(acceptLanguage) : []),
  ];

  for (const region of regions) {
    const currency = currencyForRegion(region);
    if (currency) {
      return currency;
    }
  }

  return DEFAULT_CURRENCY;
}
