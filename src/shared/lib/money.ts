export interface MoneyFormatter {
  /** Always shows the currency's minor units, e.g. `$1,450.00`. */
  format(amountMinor: number): string;
  /** Drops the minor units when they are zero, e.g. `$12,600` but `$12,600.50`. */
  formatShort(amountMinor: number): string;
}

function assertMinorUnits(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError(
      `Money amounts must be whole minor units, received ${amountMinor}`,
    );
  }
}

/**
 * Builds the Intl formatters once so they can be reused for every amount on a page.
 * Amounts are integers in the currency's minor units (cents, paisa…).
 */
export function createMoneyFormatter(
  currency: string,
  locale: string,
): MoneyFormatter {
  const full = new Intl.NumberFormat(locale, { style: "currency", currency });
  const short = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    trailingZeroDisplay: "stripIfInteger",
  });
  const divisor = 10 ** (full.resolvedOptions().maximumFractionDigits ?? 2);

  return {
    format(amountMinor) {
      assertMinorUnits(amountMinor);
      return full.format(amountMinor / divisor);
    },
    formatShort(amountMinor) {
      assertMinorUnits(amountMinor);
      return short.format(amountMinor / divisor);
    },
  };
}

/** How many minor-unit digits a currency uses: 2 for USD, 0 for JPY, 3 for KWD. */
export function currencyMinorDigits(currency: string): number {
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

export type MoneyInputError =
  "empty" | "invalid" | "not-positive" | "too-precise" | "too-large";

export type MoneyInputResult =
  { ok: true; amountMinor: number } | { ok: false; error: MoneyInputError };

const SPACES = /[\s\u00a0\u202f]/g;
const IS_SPACE = /^[\s  ]$/;
const DIGITS = /^\d+$/;
// After a group separator: 3 digits (1,450) or 2 digits for Indian-style grouping (1,45,000).
const GROUP_CHUNK = /^\d{2,3}$/;

function separatorsFor(locale: string): { decimal: string; group: string } {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find((part) => part.type === "group")?.value ?? ",";
  return {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    // Spaces are removed up front, so space-like group separators need no handling.
    group: IS_SPACE.test(group) ? "" : group,
  };
}

/** The ways someone may write this currency next to an amount: "USD", "$", "US$"… longest first. */
function currencyAffixes(currency: string, locale: string): string[] {
  const symbols = (["symbol", "narrowSymbol"] as const).map(
    (currencyDisplay) =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        currencyDisplay,
      })
        .formatToParts(1)
        .find((part) => part.type === "currency")?.value,
  );

  return [...new Set([currency, ...symbols])]
    .filter((affix): affix is string => Boolean(affix))
    .map((affix) => affix.replace(SPACES, "").toUpperCase())
    .sort((a, b) => b.length - a.length);
}

/** Removes one currency symbol or code before and/or after the number; nothing else. */
function stripCurrencyAffixes(text: string, affixes: string[]): string {
  let result = text;
  const prefix = affixes.find((affix) =>
    result.toUpperCase().startsWith(affix),
  );
  if (prefix) {
    result = result.slice(prefix.length);
  }
  const suffix = affixes.find((affix) => result.toUpperCase().endsWith(affix));
  if (suffix) {
    result = result.slice(0, -suffix.length);
  }
  return result;
}

/** Digits of the whole part, or null if a group separator is misplaced ("12.50" in de-DE). */
function parseWholePart(text: string, group: string): string | null {
  if (text === "") {
    return "0"; // ".50" means 0.50
  }
  if (group === "" || !text.includes(group)) {
    return DIGITS.test(text) ? text : null;
  }

  const [first = "", ...rest] = text.split(group);
  const last = rest.at(-1) ?? "";
  const isWellGrouped =
    /^\d{1,3}$/.test(first) &&
    rest.every((chunk) => GROUP_CHUNK.test(chunk)) &&
    last.length === 3;

  return isWellGrouped ? [first, ...rest].join("") : null;
}

/**
 * Turns what someone typed ("1,450.50", "$12", "1.450,50 €" in de-DE) into a positive
 * amount in minor units. It uses string arithmetic only, so no floating-point error can
 * creep in, and it rejects rather than guesses: more decimals than the currency has, or
 * a separator in the wrong place, is an error instead of a silently different amount.
 */
export function parseMoneyInput(
  input: string,
  { currency, locale }: { currency: string; locale: string },
): MoneyInputResult {
  const trimmed = input.trim();
  if (trimmed === "") {
    return { ok: false, error: "empty" };
  }
  if (trimmed.includes("-")) {
    return { ok: false, error: "not-positive" };
  }

  const number = stripCurrencyAffixes(
    trimmed.replace(SPACES, ""),
    currencyAffixes(currency, locale),
  );
  if (!/\d/.test(number)) {
    return { ok: false, error: "invalid" };
  }

  const { decimal, group } = separatorsFor(locale);
  const [wholeText = "", fraction = "", ...extra] = number.split(decimal);

  const whole = parseWholePart(wholeText, group);
  if (
    whole === null ||
    extra.length > 0 ||
    (fraction !== "" && !DIGITS.test(fraction))
  ) {
    return { ok: false, error: "invalid" };
  }

  const minorDigits = currencyMinorDigits(currency);
  if (fraction.length > minorDigits) {
    return { ok: false, error: "too-precise" };
  }

  const amountMinor = Number(`${whole}${fraction.padEnd(minorDigits, "0")}`);
  if (!Number.isSafeInteger(amountMinor)) {
    return { ok: false, error: "too-large" };
  }
  if (amountMinor === 0) {
    return { ok: false, error: "not-positive" };
  }

  return { ok: true, amountMinor };
}

/** Adds amounts in minor units, refusing a total that would no longer be exact. */
export function sumMinorUnits(amounts: Iterable<number>): number {
  let total = 0;
  for (const amount of amounts) {
    assertMinorUnits(amount);
    total += amount;
  }
  assertMinorUnits(total);
  return total;
}

/** The symbol shown next to an amount field, e.g. "$" for USD in en-US or "€" for EUR. */
export function currencySymbol(currency: string, locale: string): string {
  return (
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    })
      .formatToParts(0)
      .find((part) => part.type === "currency")?.value ?? currency
  );
}

type MoneyContext = { currency: string; locale: string };

/** Whole-number grouping in the locale, always with Latin digits so the parser can read it. */
function groupDigits(digits: string, locale: string): string {
  return new Intl.NumberFormat(locale, {
    useGrouping: true,
    numberingSystem: "latn",
  }).format(BigInt(digits));
}

/**
 * An amount as it appears in an amount field, e.g. 145050 → "1,450.50" (en-US) or
 * "1.450,50" (de-DE). Built from the digits, never by dividing, so it is always exact.
 * `parseMoneyInput` reads it back to the same amount.
 */
export function formatAmountForInput(
  amountMinor: number,
  { currency, locale }: MoneyContext,
): string {
  assertMinorUnits(amountMinor);
  if (amountMinor < 0) {
    throw new RangeError("Amount fields only hold positive amounts");
  }
  const minorDigits = currencyMinorDigits(currency);
  const digits = String(amountMinor).padStart(minorDigits + 1, "0");
  const whole = groupDigits(
    digits.slice(0, digits.length - minorDigits),
    locale,
  );
  if (minorDigits === 0) {
    return whole;
  }
  return `${whole}${separatorsFor(locale).decimal}${digits.slice(-minorDigits)}`;
}

/** Longest whole part an amount field accepts; beyond this amounts stop being exact. */
const MAX_WHOLE_DIGITS = 13;

/**
 * Re-formats an amount field's text while someone types: digits are grouped the
 * locale's way ("17000" → "17,000"), one decimal separator is allowed, and no more
 * decimals than the currency has. Anything else typed is dropped.
 */
export function formatAmountWhileTyping(
  text: string,
  { currency, locale }: MoneyContext,
): string {
  const { decimal } = separatorsFor(locale);
  const minorDigits = currencyMinorDigits(currency);
  let whole = "";
  let fraction = "";
  let hasDecimal = false;

  for (const character of text) {
    if (character >= "0" && character <= "9") {
      if (!hasDecimal) {
        whole += character;
      } else if (fraction.length < minorDigits) {
        fraction += character;
      }
    } else if (character === decimal && minorDigits > 0) {
      hasDecimal = true;
    }
  }

  whole = whole.replace(/^0+(?=d)/, "").slice(0, MAX_WHOLE_DIGITS);
  if (whole === "" && !hasDecimal) {
    return "";
  }

  const grouped = groupDigits(whole === "" ? "0" : whole, locale);
  return hasDecimal ? `${grouped}${decimal}${fraction}` : grouped;
}

/** How many digits and decimal separators come before `position` in an amount field. */
export function countAmountCharacters(
  text: string,
  position: number,
  locale: string,
): number {
  const { decimal } = separatorsFor(locale);
  let count = 0;
  for (const character of text.slice(0, position)) {
    if ((character >= "0" && character <= "9") || character === decimal) {
      count += 1;
    }
  }
  return count;
}

/**
 * Where the cursor goes after re-formatting: just after the same number of digits
 * and decimal separators as before, so grouping never makes it jump.
 */
export function positionAfterAmountCharacters(
  text: string,
  count: number,
  locale: string,
): number {
  if (count <= 0) {
    return 0;
  }
  const { decimal } = separatorsFor(locale);
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index] ?? "";
    if ((character >= "0" && character <= "9") || character === decimal) {
      seen += 1;
      if (seen === count) {
        return index + 1;
      }
    }
  }
  return text.length;
}
