/** A calendar date as `YYYY-MM-DD`, with no time or time zone attached. */
export type CalendarDate = string;

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateFormatter {
  /** `2026-12-01` → "Dec 1". */
  formatShort(date: CalendarDate): string;
  /** `2026-12-01` → "Dec 1, 2026": short enough for a half-width field. */
  formatMedium(date: CalendarDate): string;
  /** `2026-12-01` → "Tuesday, December 1, 2026", e.g. for screen readers. */
  formatLong(date: CalendarDate): string;
  /** `2026-12-02`, `2026-12-23` → "Dec 2 – 23"; one date when both are the same day. */
  formatShortRange(from: CalendarDate, to: CalendarDate): string;
  /** `2026-12-01` → "1": the day of the month in the locale's digits. */
  formatDay(date: CalendarDate): string;
  /** Short weekday names, starting on `firstDayOfWeek` (1 = Monday … 7 = Sunday). */
  weekdayNames(firstDayOfWeek: number): { short: string; long: string }[];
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
  const inUtc = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options });
  const short = inUtc({ month: "short", day: "numeric" });
  const medium = inUtc({ month: "short", day: "numeric", year: "numeric" });
  const long = inUtc({ dateStyle: "full" });
  const day = inUtc({ day: "numeric" });
  const weekdayShort = inUtc({ weekday: "short" });
  const weekdayLong = inUtc({ weekday: "long" });

  return {
    formatShort: (date) => short.format(toUtcDate(date)),
    formatMedium: (date) => medium.format(toUtcDate(date)),
    formatShortRange: (from, to) =>
      short.formatRange(toUtcDate(from), toUtcDate(to)),
    formatLong: (date) => long.format(toUtcDate(date)),
    formatDay: (date) => day.format(toUtcDate(date)),
    weekdayNames(firstDayOfWeek) {
      // 2024-01-01 was a Monday; walk a week from the requested first day.
      return Array.from({ length: 7 }, (_, offset) => {
        const date = addDays("2024-01-01", (firstDayOfWeek - 1 + offset) % 7);
        return {
          short: weekdayShort.format(toUtcDate(date)),
          long: weekdayLong.format(toUtcDate(date)),
        };
      });
    },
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

/** Whether `value` is a real `YYYY-MM-DD` date (so `2026-02-30` is not). */
export function isCalendarDate(value: unknown): value is CalendarDate {
  if (typeof value !== "string" || !CALENDAR_DATE_PATTERN.test(value)) {
    return false;
  }
  return toCalendarDate(toUtcDate(value)) === value;
}

/** The date `days` days after (or before, when negative) `date`. */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const next = toUtcDate(date);
  next.setUTCDate(next.getUTCDate() + days);
  return toCalendarDate(next);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to`: positive when `to` is later. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round(
    (toUtcDate(to).getTime() - toUtcDate(from).getTime()) / MS_PER_DAY,
  );
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function dayOfWeek(date: CalendarDate): number {
  return toUtcDate(date).getUTCDay() || 7;
}

/**
 * The six weeks shown for a month in a calendar, starting on `firstDayOfWeek`
 * (1 = Monday … 7 = Sunday), including the neighbouring months' days around it.
 * Always six rows so the calendar keeps the same height from month to month.
 */
export function calendarWeeks(
  firstOfMonth: CalendarDate,
  firstDayOfWeek: number,
): CalendarDate[][] {
  const leadingDays = (dayOfWeek(firstOfMonth) - firstDayOfWeek + 7) % 7;
  const start = addDays(firstOfMonth, -leadingDays);
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)),
  );
}

// Regions whose weeks start on Sunday, for runtimes without `Intl.Locale#getWeekInfo`.
const SUNDAY_FIRST_REGIONS = new Set([
  "US",
  "CA",
  "MX",
  "BR",
  "JP",
  "KR",
  "TW",
  "HK",
  "IL",
  "IN",
  "PH",
  "ZA",
  "SA",
  "PK",
]);

/** The first day of the week in a locale: 1 = Monday … 7 = Sunday. */
export function firstDayOfWeek(locale: string): number {
  try {
    const intlLocale = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const weekInfo = intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
    if (weekInfo) {
      return weekInfo.firstDay;
    }
    const region = intlLocale.maximize().region ?? "";
    return SUNDAY_FIRST_REGIONS.has(region) ? 7 : 1;
  } catch {
    return 1;
  }
}

/**
 * The same day `months` months later (or earlier), clamped to the end of shorter
 * months: Jan 31 + 1 month → Feb 28.
 */
export function addMonths(date: CalendarDate, months: number): CalendarDate {
  const start = toUtcDate(date);
  const target = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months, 1),
  );
  const daysInTargetMonth = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(start.getUTCDate(), daysInTargetMonth));
  return toCalendarDate(target);
}

const ORDINAL_RULES = new Intl.PluralRules("en", { type: "ordinal" });
const ORDINAL_SUFFIXES: Readonly<Record<string, string>> = {
  one: "st",
  two: "nd",
  few: "rd",
  other: "th",
};

/** A day of the month as an English ordinal: 1 → "1st", 22 → "22nd", 13 → "13th". */
export function formatOrdinalDay(day: number): string {
  return `${day}${ORDINAL_SUFFIXES[ORDINAL_RULES.select(day)] ?? "th"}`;
}
