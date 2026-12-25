import { addDays, type CalendarDate } from "./date";

/** A calendar month as `YYYY-MM`, e.g. `2026-12`. */
export type MonthKey = string;

const MONTH_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function parseMonthKey(monthKey: MonthKey): {
  year: number;
  month: number;
} {
  const match = MONTH_KEY_PATTERN.exec(monthKey);
  if (!match) {
    throw new RangeError(`Invalid month key "${monthKey}", expected YYYY-MM`);
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** `(2026, 12)` → `2026-12`. */
export function toMonthKey(year: number, month: number): MonthKey {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function previousMonthKey(monthKey: MonthKey): MonthKey {
  const { year, month } = parseMonthKey(monthKey);
  return month === 1 ? toMonthKey(year - 1, 12) : toMonthKey(year, month - 1);
}

const MONTH_LABEL_OPTIONS: Readonly<
  Record<"long" | "monthOnly" | "short", Intl.DateTimeFormatOptions>
> = {
  long: { month: "long", year: "numeric" },
  monthOnly: { month: "long" },
  short: { month: "short" },
};

/** `2026-12` → "December 2026" (long), "December" (month only) or "Dec" (short). */
export function formatMonthLabel(
  monthKey: MonthKey,
  locale: string,
  style: keyof typeof MONTH_LABEL_OPTIONS = "long",
): string {
  const { year, month } = parseMonthKey(monthKey);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    ...MONTH_LABEL_OPTIONS[style],
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** The twelve years shown together in a year picker, e.g. 2016–2027 for 2026. */
export function yearPage(year: number): number[] {
  const first = Math.floor(year / 12) * 12;
  return Array.from({ length: 12 }, (_, index) => first + index);
}

export function nextMonthKey(monthKey: MonthKey): MonthKey {
  const { year, month } = parseMonthKey(monthKey);
  return month === 12 ? toMonthKey(year + 1, 1) : toMonthKey(year, month + 1);
}

/** `2026-12` → `2026-12-01`. */
export function firstDayOfMonth(monthKey: MonthKey): CalendarDate {
  parseMonthKey(monthKey);
  return `${monthKey}-01`;
}

/** `2026-12` → `2026-12-31`; `2027-02` → `2027-02-28`. */
export function lastDayOfMonth(monthKey: MonthKey): CalendarDate {
  return addDays(firstDayOfMonth(nextMonthKey(monthKey)), -1);
}

/** `2026-12-15` → `2026-12`. */
export function monthKeyOf(date: CalendarDate): MonthKey {
  const monthKey = date.slice(0, 7);
  parseMonthKey(monthKey);
  return monthKey;
}

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_KEY_PATTERN.test(value);
}

/** An entry with a date that counts in a month: usually its date's, later once carried over. */
interface MonthEntry {
  date: CalendarDate;
  month: MonthKey;
}

/**
 * The month an entry was carried over from (its own date's month), or null when it
 * counts in the month of its date.
 */
export function carriedFromMonth(entry: MonthEntry): MonthKey | null {
  const dateMonth = monthKeyOf(entry.date);
  return dateMonth < entry.month ? dateMonth : null;
}

/**
 * The month an entry counts in once its date is edited. An unchanged date keeps it
 * where it is. Otherwise it follows the new date, except that a carried-over entry
 * never moves back into a month it was carried out of.
 */
export function monthAfterDateChange(
  entry: MonthEntry,
  newDate: CalendarDate,
): MonthKey {
  if (newDate === entry.date) {
    return entry.month;
  }
  const newDateMonth = monthKeyOf(newDate);
  return carriedFromMonth(entry) !== null && newDateMonth < entry.month
    ? entry.month
    : newDateMonth;
}
