"use client";

import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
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
  parseMonthKey,
  previousMonthKey,
  toMonthKey,
  yearPage,
  type MonthKey,
} from "@/shared/lib/month";

const NAVIGATION_BUTTON_CLASS_NAME =
  "text-ink-soft hover:bg-surface-muted hover:text-ink flex size-11 items-center justify-center rounded-xl transition-colors";

// The current day, month or year is marked in teal text only while it isn't also the
// selected one, which is filled teal; otherwise the text would vanish into its background.
const PICKER_ITEM_CLASS_NAME =
  "hover:bg-surface-muted aria-[current=true]:not-aria-pressed:text-accent aria-pressed:bg-accent aria-pressed:text-on-accent flex min-h-16 items-center justify-center rounded-xl text-sm font-medium tabular-nums transition-colors aria-pressed:font-semibold aria-[current=true]:font-semibold";

const MONTH_NUMBERS = Array.from({ length: 12 }, (_, index) => index + 1);

type CalendarView = "days" | "months" | "years";

interface CalendarHeaderProps {
  title: ReactNode;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}

function CalendarHeader({
  title,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: CalendarHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <button
        type="button"
        aria-label={previousLabel}
        onClick={onPrevious}
        className={NAVIGATION_BUTTON_CLASS_NAME}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      {title}
      <button
        type="button"
        aria-label={nextLabel}
        onClick={onNext}
        className={NAVIGATION_BUTTON_CLASS_NAME}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}

const TITLE_BUTTON_CLASS_NAME =
  "font-display hover:bg-surface-muted flex min-h-11 items-center gap-1 rounded-xl px-3 text-[15px] font-semibold transition-colors";

interface CalendarProps {
  value: CalendarDate | undefined;
  onSelect: (date: CalendarDate) => void;
  today: CalendarDate;
  locale: string;
}

/**
 * A month grid following the WAI-ARIA date-picker pattern: one day is tabbable at a
 * time; arrow keys move by day and week, Home/End to the week's edges and
 * Page Up/Down by month. The title switches the panel to a month picker, and its title
 * to a year picker, so a distant month is three taps away instead of many.
 */
export function Calendar({ value, onSelect, today, locale }: CalendarProps) {
  const dates = useMemo(() => createDateFormatter(locale), [locale]);
  const weekStart = useMemo(() => firstDayOfWeek(locale), [locale]);
  const weekdays = useMemo(
    () => dates.weekdayNames(weekStart),
    [dates, weekStart],
  );
  const headingId = useId();

  const [view, setView] = useState<CalendarView>("days");
  const [visibleMonth, setVisibleMonth] = useState<MonthKey>(
    monthKeyOf(value ?? today),
  );
  // The year the month picker is showing; the year picker highlights it.
  const [pickerYear, setPickerYear] = useState(
    () => parseMonthKey(visibleMonth).year,
  );
  // The page of years shown, so paging doesn't move the highlight off the viewed year.
  const [yearsPageYear, setYearsPageYear] = useState(pickerYear);
  const [focusedDate, setFocusedDate] = useState<CalendarDate>(value ?? today);
  const shouldMoveFocus = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const weeks = useMemo(
    () => calendarWeeks(firstDayOfMonth(visibleMonth), weekStart),
    [visibleMonth, weekStart],
  );
  // The tabbable day: the focused one if it's in view, otherwise the 1st of the month.
  const tabbableDate =
    monthKeyOf(focusedDate) === visibleMonth
      ? focusedDate
      : firstDayOfMonth(visibleMonth);

  // After a keyboard move or a view change, focus follows: the focused day, or the
  // picked (else first) item of the month or year picker.
  useEffect(() => {
    if (!shouldMoveFocus.current) {
      return;
    }
    shouldMoveFocus.current = false;
    const panel = panelRef.current;
    const target =
      view === "days"
        ? panel?.querySelector<HTMLButtonElement>(
            `[data-date="${focusedDate}"]`,
          )
        : (panel?.querySelector<HTMLButtonElement>(
            '[data-picker-item][aria-pressed="true"]',
          ) ?? panel?.querySelector<HTMLButtonElement>("[data-picker-item]"));
    target?.focus();
  }, [focusedDate, view]);

  function focusDate(date: CalendarDate) {
    shouldMoveFocus.current = true;
    setFocusedDate(date);
    setVisibleMonth(monthKeyOf(date));
  }

  function showView(next: CalendarView) {
    shouldMoveFocus.current = true;
    setView(next);
  }

  function pickMonth(month: MonthKey) {
    setVisibleMonth(month);
    setFocusedDate(
      value && monthKeyOf(value) === month ? value : firstDayOfMonth(month),
    );
    showView("days");
  }

  function pickYear(year: number) {
    setPickerYear(year);
    showView("months");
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

  const currentMonth = monthKeyOf(today);
  const years = yearPage(yearsPageYear);

  return (
    <div ref={panelRef} className="flex flex-col gap-1">
      {view === "days" ? (
        <div
          key="days"
          className="animate-page-enter flex flex-col gap-1 motion-reduce:animate-none"
        >
          <CalendarHeader
            title={
              <button
                type="button"
                aria-live="polite"
                onClick={() => {
                  setPickerYear(parseMonthKey(visibleMonth).year);
                  showView("months");
                }}
                className={TITLE_BUTTON_CLASS_NAME}
              >
                <span id={headingId}>
                  {formatMonthLabel(visibleMonth, locale)}
                </span>
                <span className="sr-only">, choose month and year</span>
                <ChevronDown className="text-muted size-4" aria-hidden="true" />
              </button>
            }
            previousLabel={`Previous month, ${formatMonthLabel(previousMonthKey(visibleMonth), locale)}`}
            nextLabel={`Next month, ${formatMonthLabel(nextMonthKey(visibleMonth), locale)}`}
            onPrevious={() => setVisibleMonth(previousMonthKey(visibleMonth))}
            onNext={() => setVisibleMonth(nextMonthKey(visibleMonth))}
          />

          <table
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
                    const isInMonth = monthKeyOf(date) === visibleMonth;
                    return (
                      <td key={date} className="p-0 text-center">
                        <button
                          type="button"
                          data-date={date}
                          tabIndex={date === tabbableDate ? 0 : -1}
                          aria-label={dates.formatLong(date)}
                          aria-pressed={date === value}
                          aria-current={date === today ? "date" : undefined}
                          onClick={() => onSelect(date)}
                          onFocus={() => setFocusedDate(date)}
                          className={`hover:bg-surface-muted aria-[current=date]:not-aria-pressed:text-accent aria-pressed:bg-accent aria-pressed:text-on-accent mx-auto flex size-11 items-center justify-center rounded-full text-sm tabular-nums transition-colors aria-pressed:font-semibold aria-[current=date]:font-semibold ${isInMonth ? "text-ink" : "text-muted/60"}`}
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
        </div>
      ) : null}

      {view === "months" ? (
        <div
          key="months"
          className="animate-page-enter flex flex-col gap-2 motion-reduce:animate-none"
        >
          <CalendarHeader
            title={
              <button
                type="button"
                aria-live="polite"
                onClick={() => {
                  setYearsPageYear(pickerYear);
                  showView("years");
                }}
                className={TITLE_BUTTON_CLASS_NAME}
              >
                {pickerYear}
                <span className="sr-only">, choose year</span>
                <ChevronDown className="text-muted size-4" aria-hidden="true" />
              </button>
            }
            previousLabel={`Previous year, ${pickerYear - 1}`}
            nextLabel={`Next year, ${pickerYear + 1}`}
            onPrevious={() => setPickerYear(pickerYear - 1)}
            onNext={() => setPickerYear(pickerYear + 1)}
          />
          <div className="grid grid-cols-3 gap-1.5 pb-1">
            {MONTH_NUMBERS.map((monthNumber) => {
              const month = toMonthKey(pickerYear, monthNumber);
              return (
                <button
                  key={month}
                  type="button"
                  data-picker-item
                  aria-label={formatMonthLabel(month, locale)}
                  aria-pressed={month === visibleMonth}
                  aria-current={month === currentMonth ? true : undefined}
                  onClick={() => pickMonth(month)}
                  className={PICKER_ITEM_CLASS_NAME}
                >
                  {formatMonthLabel(month, locale, "short")}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {view === "years" ? (
        <div
          key="years"
          className="animate-page-enter flex flex-col gap-2 motion-reduce:animate-none"
        >
          <CalendarHeader
            title={
              <span
                aria-live="polite"
                className="font-display px-3 text-[15px] font-semibold tabular-nums"
              >
                {years[0]}–{years[years.length - 1]}
              </span>
            }
            previousLabel="Earlier years"
            nextLabel="Later years"
            onPrevious={() => setYearsPageYear(yearsPageYear - 12)}
            onNext={() => setYearsPageYear(yearsPageYear + 12)}
          />
          <div className="grid grid-cols-3 gap-1.5 pb-1">
            {years.map((year) => (
              <button
                key={year}
                type="button"
                data-picker-item
                aria-pressed={year === pickerYear}
                aria-current={
                  parseMonthKey(currentMonth).year === year ? true : undefined
                }
                onClick={() => pickYear(year)}
                className={PICKER_ITEM_CLASS_NAME}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      ) : null}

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
