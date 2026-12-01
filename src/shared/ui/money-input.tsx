"use client";

import {
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type ComponentProps,
  type Ref,
} from "react";
import {
  countAmountCharacters,
  currencySymbol,
  formatAmountWhileTyping,
  parseMoneyInput,
  positionAfterAmountCharacters,
} from "@/shared/lib/money";
import { assignRef } from "@/shared/lib/refs";
import { INPUT_CLASS_NAME } from "./form-field";

interface MoneyInputProps extends Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "type"
> {
  value: string;
  onChange: (value: string) => void;
  currency: string;
  locale: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * An amount field that groups digits as you type ("17000" → "17,000"), the way the
 * person's locale writes numbers, without making the cursor jump.
 */
export function MoneyInput({
  value,
  onChange,
  currency,
  locale,
  className,
  ref,
  ...props
}: MoneyInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingCursor = useRef<number | null>(null);
  const context = { currency, locale };

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (pendingCursor.current !== null && input === document.activeElement) {
      input?.setSelectionRange(pendingCursor.current, pendingCursor.current);
    }
    pendingCursor.current = null;
  });

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const inputType = (event.nativeEvent as InputEvent).inputType;
    let text = input.value;
    let cursor = input.selectionStart ?? text.length;

    // Pasted text that doesn't read cleanly stays as pasted, so the field shows an
    // error instead of silently turning e.g. "12.50" into 1.250 € in German.
    if (inputType === "insertFromPaste" && !parseMoneyInput(text, context).ok) {
      onChange(text);
      return;
    }

    // Deleting just a group separator would be undone at once by re-grouping, so
    // Backspace removes the digit before it and Delete the digit after it instead.
    const removedOnlySeparator =
      countAmountCharacters(value, value.length, locale) ===
      countAmountCharacters(text, text.length, locale);
    if (
      removedOnlySeparator &&
      inputType === "deleteContentBackward" &&
      cursor > 0
    ) {
      text = text.slice(0, cursor - 1) + text.slice(cursor);
      cursor -= 1;
    } else if (removedOnlySeparator && inputType === "deleteContentForward") {
      text = text.slice(0, cursor) + text.slice(cursor + 1);
    }

    const charactersBeforeCursor = countAmountCharacters(text, cursor, locale);
    const formatted = formatAmountWhileTyping(text, context);
    pendingCursor.current = positionAfterAmountCharacters(
      formatted,
      charactersBeforeCursor,
      locale,
    );
    onChange(formatted);
  }

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="text-muted pointer-events-none absolute inset-y-0 left-4 flex items-center text-[15px]"
      >
        {currencySymbol(currency, locale)}
      </span>
      <input
        ref={(element) => {
          inputRef.current = element;
          assignRef(ref, element);
        }}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={handleChange}
        className={`${INPUT_CLASS_NAME} pl-9 tabular-nums ${className ?? ""}`}
        {...props}
      />
    </div>
  );
}
