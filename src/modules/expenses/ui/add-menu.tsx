"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Plus,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { useIncomeEditor } from "@/modules/income/ui/income-editor";
import { useLoanEditor } from "@/modules/lending/ui/loan-editor";
import { buttonClassName } from "@/shared/ui/button";
import { LABEL_CLASS_NAME } from "@/shared/ui/form-field";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "@/shared/ui/use-floating-panel";
import { useExpenseEditor } from "./expense-editor";

type Choice = "expense" | "loan" | "income";

/** Static, so it's built once. Expense comes first: it's what's added most. */
const CHOICES: ReadonlyArray<{
  choice: Choice;
  title: string;
  detail: string;
  icon: LucideIcon;
  tile: string;
}> = [
  {
    choice: "expense",
    title: "Expense",
    detail: "Money you spent, or a bill to pay.",
    icon: ReceiptText,
    tile: "bg-accent-soft text-accent",
  },
  {
    choice: "loan",
    title: "Money lent",
    detail: "Money you'll get back. Not counted as spent.",
    icon: ArrowUpRight,
    tile: "bg-tone-sky-soft text-tone-sky",
  },
  {
    choice: "income",
    title: "Income",
    detail: "Salary or other money coming in.",
    icon: ArrowDownLeft,
    tile: "bg-tone-green-soft text-tone-green",
  },
];

interface AddMenuProps {
  /** A button beside the month on larger screens, or the floating + on phones. */
  placement: "inline" | "floating";
  /** The month things are added to, e.g. "December". */
  monthName: string;
}

/**
 * "Add": one button that asks what's being added, then opens that thing's own sheet.
 * Each choice says what it's for, like the Month options menu.
 */
export function AddMenu({ placement, monthName }: AddMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const titleId = useId();
  const expenseEditor = useExpenseEditor();
  const loanEditor = useLoanEditor();
  const incomeEditor = useIncomeEditor();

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
    // Expense is ready to pick straight away with Enter.
    initialFocus: (panel) => panel.querySelector("button"),
    align: "end",
  });

  function pick(choice: Choice) {
    close();
    const open = {
      expense: expenseEditor.openNew,
      loan: loanEditor.openNew,
      income: incomeEditor.openNew,
    }[choice];
    open();
  }

  const toggle = () => (isOpen ? close() : setIsOpen(true));
  const triggerProps = {
    ref: triggerRef,
    type: "button" as const,
    onClick: toggle,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": isOpen,
    "aria-controls": panelId,
  };

  return (
    <>
      {placement === "floating" ? (
        <button
          {...triggerProps}
          aria-label="Add"
          className="group bg-accent text-on-accent hover:bg-accent-hover shadow-accent/35 fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex size-15 items-center justify-center rounded-[20px] shadow-lg transition-colors md:hidden"
        >
          <Plus
            className="size-7 transition-transform duration-200 group-aria-expanded:rotate-45 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </button>
      ) : (
        <button
          {...triggerProps}
          className={`group ${buttonClassName("primary")}`}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add
          <ChevronDown
            className="size-4 opacity-80 transition-transform duration-200 group-aria-expanded:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </button>
      )}

      <div
        ref={panelRef}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-labelledby={titleId}
        data-open={isOpen}
        className={`${FLOATING_PANEL_CLASS_NAME} w-88`}
      >
        {/* Layout lives on this wrapper, never on the popover itself (see the class). */}
        <div className="flex flex-col gap-1">
          <p id={titleId} className={`${LABEL_CLASS_NAME} px-3 pt-1.5 pb-1`}>
            Add to {monthName}
          </p>
          {CHOICES.map(({ choice, title, detail, icon: Icon, tile }) => (
            <button
              key={choice}
              type="button"
              onClick={() => pick(choice)}
              className="hover:bg-surface-muted focus-visible:bg-surface-muted flex min-h-11 items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors"
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${tile}`}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-ink text-[15px] font-semibold">
                  {title}
                </span>
                <span className="text-muted text-[13px] leading-snug">
                  {detail}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
