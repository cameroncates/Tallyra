/** A calendar date as `YYYY-MM-DD`, with no time or time zone attached. */
export type CalendarDate = string;

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateFormatter {
  /** `2026-12-01` → "Dec 1". */
  formatShort(date: CalendarDate): string;
}

/** `2026-12-01` → a `Date` at UTC midnight, the form Postgres `date` columns use. */
export function toUtcDate(date: CalendarDate): Date {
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

/** A `Date` from a Postgres `date` column (UTC midnight) → `2026-12-01`. */
export function toCalendarDate(date: Date): CalendarDate {
  return date.toISOString().slice(0, 10);
}

/** The calendar date it is at `now` for someone in `timeZone`. */
export function currentCalendarDate(now: Date, timeZone: string): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}
