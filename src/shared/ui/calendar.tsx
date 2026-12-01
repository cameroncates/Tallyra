"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  addDays,
  addMonths,
  calendarWeeks,
  createDateFormatter,
  dayOfWeek,
  firstDayOfWeek,
  type CalendarDate,
} from "@/shared/lib/date";
import {
  firstDayOfMonth,
  formatMonthLabel,
  monthKeyOf,
  nextMonthKey,
  previousMonthKey,
  type MonthKey,
} from "@/shared/lib/month";

const NAVIGATION_BUTTON_CLASS_NAME =
  "text-ink-soft hover:bg-surface-muted hover:text-ink flex size-11 items-center justify-center rounded-xl transition-colors";

interface CalendarProps {
  value: CalendarDate | undefined;
  onSelect: (date: CalendarDate) => void;
  today: CalendarDate;
  locale: string;
}

/**
 * A month grid following the WAI-ARIA date-picker pattern: one day is tabbable at a
 * time; arrow keys move by day and week, Home/End to the week's edges and
 * Page Up/Down by month.
 */
export function Calendar({ value, onSelect, today, locale }: CalendarProps) {
  const dates = useMemo(() => createDateFormatter(locale), [locale]);
  const weekStart = useMemo(() => firstDayOfWeek(locale), [locale]);
  const weekdays = useMemo(
    () => dates.weekdayNames(weekStart),
    [dates, weekStart],
  );
  const headingId = useId();

  const [visibleMonth, setVisibleMonth] = useState<MonthKey>(
    monthKeyOf(value ?? today),
  );
  const [focusedDate, setFocusedDate] = useState<CalendarDate>(value ?? today);
  const shouldMoveFocus = useRef(false);
  const gridRef = useRef<HTMLTableElement>(null);

  const weeks = useMemo(
    () => calendarWeeks(firstDayOfMonth(visibleMonth), weekStart),
    [visibleMonth, weekStart],
  );
  // The tabbable day: the focused one if it's in view, otherwise the 1st of the month.
  const tabbableDate =
    monthKeyOf(focusedDate) === visibleMonth
      ? focusedDate
      : firstDayOfMonth(visibleMonth);

  useEffect(() => {
    if (!shouldMoveFocus.current) {
      return;
    }
    shouldMoveFocus.current = false;
    gridRef.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${focusedDate}"]`)
      ?.focus();
  }, [focusedDate]);

  function focusDate(date: CalendarDate) {
    shouldMoveFocus.current = true;
    setFocusedDate(date);
    setVisibleMonth(monthKeyOf(date));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    const daysIntoWeek = (dayOfWeek(focusedDate) - weekStart + 7) % 7;
    const moves: Record<string, () => CalendarDate> = {
      ArrowLeft: () => addDays(focusedDate, -1),
      ArrowRight: () => addDays(focusedDate, 1),
      ArrowUp: () => addDays(focusedDate, -7),
      ArrowDown: () => addDays(focusedDate, 7),
      Home: () => addDays(focusedDate, -daysIntoWeek),
      End: () => addDays(focusedDate, 6 - daysIntoWeek),
      PageUp: () => addMonths(focusedDate, -1),
      PageDown: () => addMonths(focusedDate, 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      focusDate(move());
    }
  }

  const previous = previousMonthKey(visibleMonth);
  const next = nextMonthKey(visibleMonth);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={`Previous month, ${formatMonthLabel(previous, locale)}`}
          onClick={() => setVisibleMonth(previous)}
          className={NAVIGATION_BUTTON_CLASS_NAME}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <span
          id={headingId}
          aria-live="polite"
          className="font-display text-[15px] font-semibold"
        >
          {formatMonthLabel(visibleMonth, locale)}
        </span>
        <button
          type="button"
          aria-label={`Next month, ${formatMonthLabel(next, locale)}`}
          onClick={() => setVisibleMonth(next)}
          className={NAVIGATION_BUTTON_CLASS_NAME}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
      </div>

      <table
        ref={gridRef}
        role="grid"
        aria-labelledby={headingId}
        onKeyDown={handleKeyDown}
        className="w-full table-fixed border-collapse"
      >
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th
                key={weekday.long}
                scope="col"
                abbr={weekday.long}
                className="text-muted pb-1 text-xs font-medium"
              >
                {weekday.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const isSelected = date === value;
                const isInMonth = monthKeyOf(date) === visibleMonth;
                return (
                  <td key={date} className="p-0 text-center">
                    <button
                      type="button"
                      data-date={date}
                      tabIndex={date === tabbableDate ? 0 : -1}
                      aria-label={dates.formatLong(date)}
                      aria-pressed={isSelected}
                      aria-current={date === today ? "date" : undefined}
                      onClick={() => onSelect(date)}
                      onFocus={() => setFocusedDate(date)}
                      className={`hover:bg-surface-muted aria-[current=date]:text-accent aria-pressed:bg-accent aria-pressed:text-on-accent mx-auto flex size-11 items-center justify-center rounded-full text-sm tabular-nums transition-colors aria-pressed:font-semibold aria-[current=date]:font-semibold ${isInMonth ? "text-ink" : "text-muted/60"}`}
                    >
                      {dates.formatDay(date)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onSelect(today)}
          className="text-accent hover:bg-accent-soft min-h-11 rounded-xl px-3 text-sm font-semibold transition-colors"
        >
          Today
        </button>
      </div>
    </div>
  );
}
