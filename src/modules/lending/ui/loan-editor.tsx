"use client";

import { HandCoins } from "lucide-react";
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
import type { Loan } from "../domain/loan";
import { LoanForm } from "./loan-form";
import { RepaymentForm } from "./repayment-form";

interface LoanEditorActions {
  openNew: () => void;
  openEdit: (loan: Loan) => void;
  openRepayment: (loan: Loan) => void;
}

/**
 * Only the stable open functions are shared, never the open/closed state, so opening
 * the sheet re-renders it alone and not the rows that use it.
 */
const LoanEditorContext = createContext<LoanEditorActions | null>(null);

export function useLoanEditor(): LoanEditorActions {
  const actions = use(LoanEditorContext);
  if (!actions) {
    throw new Error("useLoanEditor must be used inside LoanEditorProvider");
  }
  return actions;
}

interface EditorSession {
  /** Null while recording a new loan. */
  loan: Loan | null;
  mode: "edit" | "repay";
  /** New on every open, so the form always starts fresh. */
  key: number;
}

interface LoanEditorProviderProps {
  currency: string;
  locale: string;
  /** The day a new loan starts on. */
  defaultDate: CalendarDate;
  today: CalendarDate;
  /** People lent to before, offered as one-tap names on a new loan. */
  people: readonly string[];
  children: ReactNode;
}

export function LoanEditorProvider({
  currency,
  locale,
  defaultDate,
  today,
  people,
  children,
}: LoanEditorProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  // Kept after closing so the sheet's content stays put while it animates out.
  const [session, setSession] = useState<EditorSession>({
    loan: null,
    mode: "edit",
    key: 0,
  });

  const actions = useMemo<LoanEditorActions>(() => {
    const open = (loan: Loan | null, mode: EditorSession["mode"]) => {
      setSession((previous) => ({ loan, mode, key: previous.key + 1 }));
      setIsOpen(true);
    };
    return {
      openNew: () => open(null, "edit"),
      openEdit: (loan) => open(loan, "edit"),
      openRepayment: (loan) => open(loan, "repay"),
    };
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  const { loan, mode, key } = session;

  return (
    <LoanEditorContext value={actions}>
      {children}
      <Sheet
        open={isOpen}
        onClose={close}
        title={
          !loan
            ? "New loan"
            : mode === "repay"
              ? `Repayment from ${loan.person}`
              : "Edit loan"
        }
      >
        {loan && mode === "repay" ? (
          <RepaymentForm
            key={key}
            loan={loan}
            currency={currency}
            locale={locale}
            today={today}
            onDone={close}
          />
        ) : (
          <>
            {loan ? null : (
              <p className="text-muted -mt-2 text-[13px]">
                Money you&apos;ll get back. It isn&apos;t counted as spent.
              </p>
            )}
            <LoanForm
              key={key}
              loan={loan}
              currency={currency}
              locale={locale}
              defaultDate={loan?.lentOn ?? defaultDate}
              today={today}
              people={loan ? [] : people}
              onDone={close}
            />
          </>
        )}
      </Sheet>
    </LoanEditorContext>
  );
}

interface EditLoanButtonProps {
  loan: Loan;
  className?: string;
  children: ReactNode;
}

/** Makes a whole row open its loan for editing; the row's content is passed in. */
export function EditLoanButton({
  loan,
  className,
  children,
}: EditLoanButtonProps) {
  const { openEdit } = useLoanEditor();
  return (
    <button type="button" onClick={() => openEdit(loan)} className={className}>
      <span className="sr-only">Edit</span> {children}
    </button>
  );
}

/**
 * "Log repayment": opens the repayment form for one loan. `compact` shrinks it to an
 * icon when its list (a size container) is too narrow for the words.
 */
export function LogRepaymentButton({
  loan,
  compact = false,
}: {
  loan: Loan;
  compact?: boolean;
}) {
  const { openRepayment } = useLoanEditor();
  return (
    <button
      type="button"
      onClick={() => openRepayment(loan)}
      aria-label={`Log a repayment from ${loan.person}`}
      // The pill is small to match the row; the invisible ::before grows the tap area to 44px.
      className={`border-accent text-accent hover:bg-accent-soft relative inline-flex min-h-7 items-center justify-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 ${compact ? "@max-sm:size-8 @max-sm:px-0" : ""}`}
    >
      {compact ? (
        <HandCoins className="size-4 @sm:hidden" aria-hidden="true" />
      ) : null}
      <span className={compact ? "@max-sm:hidden" : undefined}>
        Log repayment
      </span>
    </button>
  );
}
