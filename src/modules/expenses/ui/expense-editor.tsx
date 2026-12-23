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
import type { Expense } from "../domain/expense";
import type { ExpenseSuggestion } from "../domain/expense-suggestions";
import { ExpenseForm } from "./expense-form";

interface ExpenseEditorActions {
  openNew: () => void;
  openEdit: (expense: Expense) => void;
}

/**
 * Only the stable open functions are shared, never the open/closed state, so opening
 * the editor re-renders the sheet alone and not the rows and buttons that use it.
 */
const ExpenseEditorContext = createContext<ExpenseEditorActions | null>(null);

export function useExpenseEditor(): ExpenseEditorActions {
  const actions = use(ExpenseEditorContext);
  if (!actions) {
    throw new Error(
      "useExpenseEditor must be used inside ExpenseEditorProvider",
    );
  }
  return actions;
}

interface EditorSession {
  expense: Expense | null;
  /** New on every open, so the form always starts fresh. */
  key: number;
}

interface ExpenseEditorProviderProps {
  currency: string;
  locale: string;
  /** Date a new expense starts with: today in the current month, else the month's first day. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  suggestions: ExpenseSuggestion[];
  children: ReactNode;
}

export function ExpenseEditorProvider({
  currency,
  locale,
  defaultDate,
  today,
  suggestions,
  children,
}: ExpenseEditorProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Kept after closing so the sheet's content stays put while it animates out.
  const [session, setSession] = useState<EditorSession>({
    expense: null,
    key: 0,
  });

  const actions = useMemo<ExpenseEditorActions>(() => {
    const open = (expense: Expense | null) => {
      setSession((previous) => ({ expense, key: previous.key + 1 }));
      setIsOpen(true);
    };
    return { openNew: () => open(null), openEdit: (expense) => open(expense) };
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <ExpenseEditorContext value={actions}>
      {children}
      <Sheet
        open={isOpen}
        onClose={close}
        title={session.expense ? "Edit expense" : "New expense"}
      >
        <ExpenseForm
          key={session.key}
          expense={session.expense}
          currency={currency}
          locale={locale}
          defaultDate={defaultDate}
          today={today}
          suggestions={suggestions}
          onDone={close}
        />
      </Sheet>
    </ExpenseEditorContext>
  );
}

interface EditExpenseButtonProps {
  expense: Expense;
  className?: string;
  children: ReactNode;
}

/** Makes a whole row open the editor for its expense; the row's content is passed in. */
export function EditExpenseButton({
  expense,
  className,
  children,
}: EditExpenseButtonProps) {
  const { openEdit } = useExpenseEditor();

  return (
    <button
      type="button"
      onClick={() => openEdit(expense)}
      className={className}
    >
      <span className="sr-only">Edit</span> {children}
    </button>
  );
}
