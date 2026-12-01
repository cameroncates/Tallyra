/** A calendar date as `YYYY-MM-DD`, with no time or time zone attached. */
export type CalendarDate = string;

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateFormatter {
  /** `2026-12-01` → "Dec 1". */
  formatShort(date: CalendarDate): string;
}

function toUtcDate(date: CalendarDate): Date {
  const match = CALENDAR_DATE_PATTERN.exec(date);
  if (!match) {
    throw new RangeError(
      `Invalid calendar date "${date}", expected YYYY-MM-DD`,
    );
  }
  return new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
}

/**
 * Builds the Intl formatter once for reuse across a page.
 * Calendar dates are formatted in UTC so they never shift by a day.
 */
export function createDateFormatter(locale: string): DateFormatter {
  const short = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });

  return {
    formatShort: (date) => short.format(toUtcDate(date)),
  };
}
