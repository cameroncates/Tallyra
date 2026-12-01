import type { CalendarDate } from "./date";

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

function toMonthKey(year: number, month: number): MonthKey {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

/** The month that `now` falls in for someone in `timeZone`. */
export function currentMonthKey(now: Date, timeZone: string): MonthKey {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);

  return toMonthKey(year, month);
}

export function previousMonthKey(monthKey: MonthKey): MonthKey {
  const { year, month } = parseMonthKey(monthKey);
  return month === 1 ? toMonthKey(year - 1, 12) : toMonthKey(year, month - 1);
}

/** `2026-12` → "December 2026" (long) or "December" (month only). */
export function formatMonthLabel(
  monthKey: MonthKey,
  locale: string,
  style: "long" | "monthOnly" = "long",
): string {
  const { year, month } = parseMonthKey(monthKey);
  return new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "long",
    ...(style === "long" ? { year: "numeric" } : {}),
  }).format(new Date(Date.UTC(year, month - 1, 1)));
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

/** `2026-12-15` → `2026-12`. */
export function monthKeyOf(date: CalendarDate): MonthKey {
  const monthKey = date.slice(0, 7);
  parseMonthKey(monthKey);
  return monthKey;
}

export function isMonthKey(value: unknown): value is MonthKey {
  return typeof value === "string" && MONTH_KEY_PATTERN.test(value);
}
