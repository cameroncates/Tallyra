"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { createDateFormatter, type CalendarDate } from "@/shared/lib/date";
import { placeNextTo } from "@/shared/lib/position";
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
  const isShown = useRef(false);
  const valueId = useId();
  const panelId = useId();

  const position = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) {
      return;
    }
    const { top, left } = placeNextTo({
      anchor: trigger.getBoundingClientRect(),
      panel: { width: panel.offsetWidth, height: panel.offsetHeight },
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
  }, []);

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    if (options?.restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    if (!isOpen) {
      if (isShown.current) {
        panel.hidePopover();
        isShown.current = false;
      }
      return;
    }

    panel.showPopover();
    isShown.current = true;
    position();
    panel
      .querySelector<HTMLButtonElement>('[data-date][tabindex="0"]')
      ?.focus();

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!panel?.contains(target) && !triggerRef.current?.contains(target)) {
        close();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", position);
    // Capture, so scrolling inside a sheet (not just the page) keeps it attached.
    window.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [isOpen, position, close]);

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
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            // Close the calendar only, not the sheet it was opened from.
            event.preventDefault();
            event.stopPropagation();
            close({ restoreFocus: true });
          }
        }}
        className="bg-surface text-ink border-border ease-emphasized fixed inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] origin-top scale-95 rounded-2xl border p-2 opacity-0 shadow-xl transition-[opacity,scale,overlay,display] transition-discrete duration-200 data-[open=true]:scale-100 data-[open=true]:opacity-100 motion-reduce:transition-none starting:data-[open=true]:scale-95 starting:data-[open=true]:opacity-0"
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
