"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useId, useMemo, useRef, useState, type Ref } from "react";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import { assignRef } from "@/shared/lib/refs";
import { Calendar } from "./calendar";
import { INPUT_CLASS_NAME } from "./form-field";

interface DateFieldProps {
  id: string;
  /** Id of the visible label, so the button is announced as "<label>, <date>". */
  labelId: string;
  value: CalendarDate | undefined;
  onChange: (date: CalendarDate) => void;
  today: CalendarDate;
  locale: string;
  invalid?: boolean;
  describedBy?: string;
  ref?: Ref<HTMLButtonElement>;
}

/**
 * A date field in the app's own style: a button showing the date that expands a
 * calendar right below it. Inline rather than a floating popup, so it is never
 * clipped inside a scrolling sheet and works the same on phones and desktop.
 */
export function DateField({
  id,
  labelId,
  value,
  onChange,
  today,
  locale,
  invalid,
  describedBy,
  ref,
}: DateFieldProps) {
  const dates = useMemo(() => createDateFormatter(locale), [locale]);
  const [isOpen, setIsOpen] = useState(false);
  // A fresh calendar on every open, showing the selected date's month again.
  const [openCount, setOpenCount] = useState(0);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const valueId = useId();
  const panelId = useId();

  function select(date: CalendarDate) {
    onChange(date);
    setIsOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="flex flex-col">
      <button
        ref={(element) => {
          triggerRef.current = element;
          assignRef(ref, element);
        }}
        id={id}
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        // A button can't be aria-invalid; the error is announced through aria-describedby.
        data-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => {
          if (!isOpen) {
            setOpenCount((count) => count + 1);
          }
          setIsOpen(!isOpen);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && isOpen) {
            // Close the calendar, not the sheet around it.
            event.preventDefault();
            event.stopPropagation();
            setIsOpen(false);
          }
        }}
        className={`${INPUT_CLASS_NAME} aria-expanded:border-accent data-invalid:border-attention flex items-center gap-3 text-left`}
      >
        <CalendarDays
          className="text-muted size-5 shrink-0"
          aria-hidden="true"
        />
        <span id={valueId} className={`flex-1 ${value ? "" : "text-muted"}`}>
          {value ? dates.formatMedium(value) : "Pick a date"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`text-muted ease-emphasized size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {/* Animates open by growing the grid row from 0 to the calendar's height. */}
      <div
        id={panelId}
        data-open={isOpen}
        inert={!isOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setIsOpen(false);
            triggerRef.current?.focus();
          }
        }}
        className="ease-emphasized grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-300 data-[open=true]:grid-rows-[1fr] data-[open=true]:opacity-100 motion-reduce:transition-none"
      >
        <div className="overflow-hidden">
          <div className="border-border mt-2 rounded-xl border p-2">
            <Calendar
              key={openCount}
              value={value}
              onSelect={select}
              today={today}
              locale={locale}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
