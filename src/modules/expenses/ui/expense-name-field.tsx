"use client";

import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import { createMoneyFormatter } from "@/shared/lib/money";
import { assignRef } from "@/shared/lib/refs";
import { INPUT_CLASS_NAME } from "@/shared/ui/form-field";
import {
  FLOATING_PANEL_CLASS_NAME,
  useFloatingPanel,
} from "@/shared/ui/use-floating-panel";
import {
  matchExpenseSuggestions,
  type ExpenseSuggestion,
} from "../domain/expense-suggestions";
import { CategoryIcon } from "./category-icon";

interface ExpenseNameFieldProps extends Omit<
  ComponentProps<"input">,
  "type" | "className"
> {
  suggestions: readonly ExpenseSuggestion[];
  onPick: (suggestion: ExpenseSuggestion) => void;
  currency: string;
  locale: string;
}

/**
 * The name field of a new expense, offering names used before as you type (a
 * combobox). Focus stays in the field; picking one fills in its category and amount.
 * It takes the form's \`register("name")\` props like a plain input.
 */
export function ExpenseNameField({
  suggestions,
  onPick,
  currency,
  locale,
  onChange,
  onBlur,
  ref,
  ...inputProps
}: ExpenseNameFieldProps) {
  const [typed, setTyped] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const money = useMemo(
    () => createMoneyFormatter(currency, locale),
    [currency, locale],
  );
  const matches = useMemo(
    () => matchExpenseSuggestions(suggestions, typed),
    [suggestions, typed],
  );
  const isShowing = isOpen && matches.length > 0;

  const close = useCallback(() => setIsOpen(false), []);

  // The list is as wide as the field; set before the panel is positioned below.
  useLayoutEffect(() => {
    if (isShowing && inputRef.current && panelRef.current) {
      panelRef.current.style.width = `${inputRef.current.offsetWidth}px`;
    }
  }, [isShowing]);

  useFloatingPanel({
    isOpen: isShowing,
    onClose: close,
    triggerRef: inputRef,
    panelRef,
    // Focus stays in the field, so typing can carry on.
    initialFocus: () => null,
  });

  function pick(suggestion: ExpenseSuggestion) {
    setTyped(suggestion.name);
    close();
    onPick(suggestion);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setTyped(event.target.value);
    setActiveIndex(0);
    setIsOpen(true);
    onChange?.(event);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && !isShowing && matches.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      return;
    }
    if (!isShowing) {
      return;
    }

    const last = matches.length - 1;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) =>
        event.key === "ArrowDown"
          ? Math.min(index + 1, last)
          : Math.max(index - 1, 0),
      );
    } else if (event.key === "Enter") {
      // Picks the suggestion instead of submitting the form.
      const active = matches[activeIndex];
      if (active) {
        event.preventDefault();
        pick(active);
      }
    } else if (event.key === "Escape") {
      // Closes the list only, not the sheet around the form.
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  return (
    <>
      <input
        ref={(element) => {
          inputRef.current = element;
          assignRef(ref, element);
        }}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isShowing}
        aria-controls={listboxId}
        aria-activedescendant={isShowing ? optionId(activeIndex) : undefined}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          close();
          onBlur?.(event);
        }}
        className={INPUT_CLASS_NAME}
        {...inputProps}
      />

      <div
        ref={panelRef}
        popover="manual"
        data-open={isShowing}
        className={FLOATING_PANEL_CLASS_NAME}
      >
        <ul id={listboxId} role="listbox" aria-label="Used before">
          {matches.map((suggestion, index) => (
            <li
              key={suggestion.name}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              // Keeps focus in the field; the click below does the picking.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(suggestion)}
              onPointerMove={() => setActiveIndex(index)}
              className="aria-selected:bg-surface-muted flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 text-[15px]"
            >
              <CategoryIcon category={suggestion.category} size="small" />
              <span className="min-w-0 flex-1 truncate">{suggestion.name}</span>
              <span className="text-muted text-sm tabular-nums">
                {money.format(suggestion.amountMinor)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
