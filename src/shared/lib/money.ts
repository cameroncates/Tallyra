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
