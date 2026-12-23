"use client";

import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CalendarDate } from "@/shared/lib/date";
import { Sheet } from "@/shared/ui/sheet";
import type { Income } from "../domain/income";
import type { IncomeSuggestion } from "../domain/income-suggestions";
import { IncomeForm } from "./income-form";

interface IncomeEditorActions {
  openNew: () => void;
  openEdit: (income: Income) => void;
}

/**
 * Only the stable open functions are shared, never the open/closed state, so opening
 * the sheet re-renders it alone and not the rows that use it.
 */
const IncomeEditorContext = createContext<IncomeEditorActions | null>(null);

export function useIncomeEditor(): IncomeEditorActions {
  const actions = use(IncomeEditorContext);
  if (!actions) {
    throw new Error("useIncomeEditor must be used inside IncomeEditorProvider");
  }
  return actions;
}

interface EditorSession {
  /** Null while recording a new entry. */
  income: Income | null;
  /** New on every open, so the form always starts fresh. */
  key: number;
}

interface IncomeEditorProviderProps {
  currency: string;
  locale: string;
  /** The date a new entry starts with. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  /** Sources used before, offered as one-tap names on a new entry. */
  suggestions: readonly IncomeSuggestion[];
  children: ReactNode;
}

export function IncomeEditorProvider({
  currency,
  locale,
  defaultDate,
  today,
  suggestions,
  children,
}: IncomeEditorProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Kept after closing so the sheet's content stays put while it animates out.
  const [session, setSession] = useState<EditorSession>({
    income: null,
    key: 0,
  });

  const actions = useMemo<IncomeEditorActions>(() => {
    const open = (income: Income | null) => {
      setSession((previous) => ({ income, key: previous.key + 1 }));
      setIsOpen(true);
    };
    return { openNew: () => open(null), openEdit: (income) => open(income) };
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <IncomeEditorContext value={actions}>
      {children}
      <Sheet
        open={isOpen}
        onClose={close}
        title={session.income ? "Edit income" : "New income"}
      >
        <IncomeForm
          key={session.key}
          income={session.income}
          currency={currency}
          locale={locale}
          defaultDate={defaultDate}
          today={today}
          suggestions={session.income ? [] : suggestions}
          onDone={close}
        />
      </Sheet>
    </IncomeEditorContext>
  );
}

interface EditIncomeButtonProps {
  income: Income;
  className?: string;
  children: ReactNode;
}

/** Makes a whole row open its income for editing; the row's content is passed in. */
export function EditIncomeButton({
  income,
  className,
  children,
}: EditIncomeButtonProps) {
  const { openEdit } = useIncomeEditor();
  return (
    <button
      type="button"
      onClick={() => openEdit(income)}
      className={className}
    >
      <span className="sr-only">Edit</span> {children}
    </button>
  );
}
