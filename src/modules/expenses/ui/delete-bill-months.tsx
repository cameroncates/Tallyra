"use client";

import { Trash2 } from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { Button } from "@/shared/ui/button";
import { LABEL_CLASS_NAME } from "@/shared/ui/form-field";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "@/shared/ui/use-floating-panel";
import type { RecurringScope } from "../domain/recurring-expense";

/** What each choice says under its title, given the month, e.g. "December 2026". */
export type DeleteMonthsDetails = Readonly<
  Record<RecurringScope, (month: string) => string>
>;

const BILL_DETAILS: DeleteMonthsDetails = {
  thisMonth: (month) => `Just ${month}. The bill continues.`,
  futureMonths: (month) =>
    `${month} and later unpaid months. Paid months stay.`,
};

const CHOICES: ReadonlyArray<{ scope: RecurringScope; title: string }> = [
  { scope: "thisMonth", title: "Only this month" },
  { scope: "futureMonths", title: "This and future months" },
];

interface DeleteBillMonthsProps {
  /** The month being deleted, e.g. "December 2026". */
  monthLabel: string;
  onDelete: (scope: RecurringScope) => void;
  disabled: boolean;
  /** The words under each choice; a monthly bill's by default. */
  details?: DeleteMonthsDetails;
}

/**
 * "Delete" for a month of a bill: a floating panel asks which months go. Choosing is
 * the only step; there's no "are you sure?", since deleting can be undone.
 */
export function DeleteBillMonths({
  monthLabel,
  onDelete,
  disabled,
  details = BILL_DETAILS,
}: DeleteBillMonthsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const titleId = useId();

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
    initialFocus: (panel) => panel.querySelector("button"),
  });

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="text-attention hover:text-attention -ml-2 px-3"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete
      </Button>

      <div
        ref={panelRef}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-labelledby={titleId}
        data-open={isOpen}
        className={`${FLOATING_PANEL_CLASS_NAME} w-80`}
      >
        {/* Layout lives on this wrapper: a display class on the popover itself would
            override the browser's display:none and keep it showing when closed. */}
        <div className="flex flex-col gap-1.5">
          <p id={titleId} className={`${LABEL_CLASS_NAME} px-2 pt-1 pb-1`}>
            Delete which months?
          </p>
          {CHOICES.map(({ scope, title }) => (
            <button
              key={scope}
              type="button"
              onClick={() => {
                close();
                onDelete(scope);
              }}
              className="hover:bg-surface-muted focus-visible:bg-surface-muted flex min-h-11 flex-col rounded-xl px-3 py-2.5 text-left transition-colors"
            >
              <span className="text-attention text-sm font-semibold">
                {title}
              </span>
              <span className="text-muted text-[13px]">
                {details[scope](monthLabel)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
