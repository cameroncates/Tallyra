"use client";

import { Plus } from "lucide-react";
import {
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { LoanForm } from "@/modules/lending/ui/loan-form";
import type { CalendarDate } from "@/shared/lib/date";
import { buttonClassName } from "@/shared/ui/button";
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

function useExpenseEditor(): ExpenseEditorActions {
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
  /** What a new entry is: money spent, or money lent (which isn't spending). */
  kind: NewEntryKind;
  /** New on every open, so the form always starts fresh. */
  key: number;
}

type NewEntryKind = "expense" | "loan";

const NEW_ENTRY_KINDS: readonly { kind: NewEntryKind; label: string }[] = [
  { kind: "expense", label: "Expense" },
  { kind: "loan", label: "Lent" },
];

/** Expense or Lent, at the top of the Add sheet. */
function NewEntryKindSwitch({
  kind,
  onChange,
}: {
  kind: NewEntryKind;
  onChange: (kind: NewEntryKind) => void;
}) {
  return (
    <fieldset className="-mt-1 flex flex-col gap-2">
      <legend className="sr-only">What are you adding?</legend>
      <div className="bg-surface-muted grid grid-cols-2 gap-1 rounded-xl p-1">
        {NEW_ENTRY_KINDS.map((option) => (
          <label
            key={option.kind}
            className="text-ink-soft has-checked:bg-surface has-checked:text-ink has-focus-visible:outline-accent flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-[15px] font-medium transition-colors has-checked:font-semibold has-checked:shadow-sm has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name="new-entry-kind"
              value={option.kind}
              checked={kind === option.kind}
              onChange={() => onChange(option.kind)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {kind === "loan" ? (
        <p className="text-muted text-[13px]">
          Money you&apos;ll get back. It isn&apos;t counted as spent.
        </p>
      ) : null}
    </fieldset>
  );
}

interface ExpenseEditorProviderProps {
  currency: string;
  locale: string;
  /** Date a new expense starts with: today in the current month, else the month's first day. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  suggestions: ExpenseSuggestion[];
  /** People lent to before, offered when adding a loan. */
  loanPeople: string[];
  children: ReactNode;
}

export function ExpenseEditorProvider({
  currency,
  locale,
  defaultDate,
  today,
  suggestions,
  loanPeople,
  children,
}: ExpenseEditorProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Kept after closing so the sheet's content stays put while it animates out.
  const [session, setSession] = useState<EditorSession>({
    expense: null,
    kind: "expense",
    key: 0,
  });

  const actions = useMemo<ExpenseEditorActions>(() => {
    const open = (expense: Expense | null) => {
      setSession((previous) => ({
        expense,
        kind: "expense",
        key: previous.key + 1,
      }));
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
        title={
          session.expense
            ? "Edit expense"
            : session.kind === "loan"
              ? "New loan"
              : "New expense"
        }
      >
        {session.expense ? null : (
          <NewEntryKindSwitch
            kind={session.kind}
            onChange={(kind) =>
              setSession((previous) => ({ ...previous, kind }))
            }
          />
        )}
        {session.kind === "loan" && !session.expense ? (
          <LoanForm
            key={session.key}
            loan={null}
            currency={currency}
            locale={locale}
            defaultDate={defaultDate}
            today={today}
            people={loanPeople}
            onDone={close}
          />
        ) : (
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
        )}
      </Sheet>
    </ExpenseEditorContext>
  );
}

/** "Add expense": a button beside the month on larger screens, a floating button on phones. */
export function AddExpenseButton({
  placement,
}: {
  placement: "inline" | "floating";
}) {
  const { openNew } = useExpenseEditor();

  if (placement === "floating") {
    return (
      <button
        type="button"
        aria-label="Add expense"
        onClick={openNew}
        className="bg-accent text-on-accent hover:bg-accent-hover shadow-accent/35 fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 flex size-15 items-center justify-center rounded-[20px] shadow-lg transition-colors md:hidden"
      >
        <Plus className="size-7" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={openNew}
      className={buttonClassName("primary")}
    >
      <Plus className="size-4" aria-hidden="true" />
      Add expense
    </button>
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
