"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useCallback, useId, useMemo, useRef, useState, type Ref } from "react";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import { assignRef } from "@/shared/lib/refs";
import { Calendar } from "./calendar";
import { INPUT_CLASS_NAME } from "./form-field";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "./use-floating-panel";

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
 * A date field in the app's own style: a button showing the date that opens a calendar
 * in a floating panel. The panel is a native popover, so it sits in the top layer above
 * everything (even an open sheet) and is never clipped by a scrolling container.
 * It opens below the field, or above when there's more room there.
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
  const panelRef = useRef<HTMLDivElement>(null);
  const valueId = useId();
  const panelId = useId();

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    if (options?.restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useFloatingPanel({
    isOpen,
    onClose: close,
    triggerRef,
    panelRef,
    initialFocus: (panel) =>
      panel.querySelector<HTMLButtonElement>('[data-date][tabindex="0"]'),
  });

  function select(date: CalendarDate) {
    onChange(date);
    close({ restoreFocus: true });
  }

  return (
    <>
      <button
        ref={(element) => {
          triggerRef.current = element;
          assignRef(ref, element);
        }}
        id={id}
        type="button"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-haspopup="dialog"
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
        className={`${INPUT_CLASS_NAME} aria-expanded:border-accent data-invalid:border-attention flex items-center gap-3 text-left`}
      >
        <CalendarDays
          className="text-muted size-5 shrink-0"
          aria-hidden="true"
        />
        <span
          id={valueId}
          className={`flex-1 truncate ${value ? "" : "text-muted"}`}
        >
          {value ? dates.formatMedium(value) : "Pick a date"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`text-muted ease-emphasized size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      <div
        ref={panelRef}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-label="Choose a date"
        data-open={isOpen}
        className={`${FLOATING_PANEL_CLASS_NAME} w-80`}
      >
        <Calendar
          key={openCount}
          value={value}
          onSelect={select}
          today={today}
          locale={locale}
        />
      </div>
    </>
  );
}
