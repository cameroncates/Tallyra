"use client";

import {
  CalendarCheck,
  ChevronDown,
  Clock,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useId, useRef, useState, useTransition } from "react";
import type { MonthKey } from "@/shared/lib/month";
import { Button } from "@/shared/ui/button";
import { LABEL_CLASS_NAME } from "@/shared/ui/form-field";
import { useToast } from "@/shared/ui/toast";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "@/shared/ui/use-floating-panel";
import {
  completeMonth,
  reopenMonth,
} from "../application/month-completion-actions";
import { expensesHref } from "../domain/routes";
import {
  monthCompletedMessage,
  monthReopenedMessage,
  type MonthNames,
} from "./month-completion-copy";

/** One choice in the menu, with its explanation already written on the server. */
export interface MonthOption {
  kind: "complete" | "reopen";
  month: MonthKey;
  title: string;
  detail: string;
  /** False while the choice exists but can't be made yet (it says why). */
  available: boolean;
  names: MonthNames;
}

const OPTION_STYLES: Readonly<
  Record<"complete" | "reopen" | "later", { icon: LucideIcon; tile: string }>
> = {
  complete: { icon: CalendarCheck, tile: "bg-accent-soft text-accent" },
  reopen: { icon: RotateCcw, tile: "bg-attention-soft text-attention" },
  later: { icon: Clock, tile: "bg-surface-muted text-muted" },
};

interface MonthOptionsProps {
  /** The month the menu is for, e.g. "December 2026". */
  monthLabel: string;
  options: MonthOption[];
}

/**
 * The Month options menu: complete the working month, or reopen the last completed one.
 * Each choice says exactly what it will do, so there's no "are you sure?"; completing
 * can be undone from its toast.
 */
export function MonthOptions({ monthLabel, options }: MonthOptionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const showToast = useToast();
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
    initialFocus: (panel) => panel.querySelector("button:not(:disabled)"),
  });

  function reopen({ month, names }: MonthOption) {
    startTransition(async () => {
      const result = await reopenMonth(month);
      if (!result.ok) {
        showToast({ message: result.formError });
        return;
      }
      router.push(expensesHref({ month }));
      showToast({
        message: monthReopenedMessage(names.month, {
          expenseCount: result.returnedCount,
          incomeCount: result.returnedIncomeCount,
        }),
      });
    });
  }

  function complete(option: MonthOption) {
    startTransition(async () => {
      const result = await completeMonth(option.month);
      if (!result.ok) {
        showToast({ message: result.formError });
        return;
      }
      router.push(expensesHref({ month: result.nextMonth }));
      showToast({
        message: monthCompletedMessage(option.names, {
          expenseCount: result.carriedCount,
          incomeCount: result.carriedIncomeCount,
        }),
        action: { label: "Undo", onAction: () => reopen(option) },
      });
    });
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="secondary"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        disabled={isPending}
        aria-label="Month options"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="aria-expanded:bg-surface-muted max-md:w-11 max-md:px-0"
      >
        <CalendarCheck className="size-[18px]" aria-hidden="true" />
        <span className="hidden md:inline">Month options</span>
        <ChevronDown
          className="text-muted hidden size-4 md:block"
          aria-hidden="true"
        />
      </Button>

      <div
        ref={panelRef}
        id={panelId}
        popover="manual"
        role="dialog"
        aria-labelledby={titleId}
        data-open={isOpen}
        className={`${FLOATING_PANEL_CLASS_NAME} w-96`}
      >
        {/* Layout lives on this wrapper, never on the popover itself (see the class). */}
        <div className="flex flex-col gap-1">
          <p id={titleId} className={`${LABEL_CLASS_NAME} px-3 pt-1.5 pb-1`}>
            {monthLabel}
          </p>
          {options.map((option) => {
            const style =
              OPTION_STYLES[option.available ? option.kind : "later"];
            const Icon = style.icon;
            return (
              <button
                key={`${option.kind}-${option.month}`}
                type="button"
                disabled={!option.available}
                onClick={() => {
                  close();
                  if (option.kind === "complete") {
                    complete(option);
                  } else {
                    reopen(option);
                  }
                }}
                className="hover:bg-surface-muted focus-visible:bg-surface-muted flex min-h-11 items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors disabled:hover:bg-transparent"
              >
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${style.tile}`}
                >
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={`text-[15px] font-semibold ${option.available ? "text-ink" : "text-muted"}`}
                  >
                    {option.title}
                  </span>
                  <span className="text-muted text-[13px] leading-snug">
                    {option.detail}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
