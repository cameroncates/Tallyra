"use client";

import { useOptimistic, useRef, useTransition, type ReactNode } from "react";
import {
  MOVE_KEY_ATTRIBUTE,
  useMoveAnimation,
} from "@/shared/ui/use-move-animation";
import { useToast } from "@/shared/ui/toast";
import { markPaid, markUnpaid } from "../application/expense-actions";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import { CarriedTag } from "./carried-tag";
import { EditExpenseButton } from "./expense-editor";
import { PaidCheck } from "./paid-check";

/** One checklist row, with its date and amount already formatted on the server. */
export interface CompactRow {
  expense: Expense;
  paid: boolean;
  /** The due date has passed, so the row reads as overdue while it's unpaid. */
  pastDue: boolean;
  dateLabel: string;
  amountLabel: string;
  /** "From Dec" when completing a month carried it over. */
  carriedFromLabel: string | null;
}

const SECTIONS = [
  { paid: false, title: "Still due", emptyMessage: "All paid." },
  { paid: true, title: "Paid", emptyMessage: "Nothing paid yet." },
] as const;

interface PaidChange {
  expenseId: string;
  paid: boolean;
}

function withPaidChange(rows: CompactRow[], change: PaidChange): CompactRow[] {
  return rows.map((row) =>
    row.expense.id === change.expenseId ? { ...row, paid: change.paid } : row,
  );
}

interface CompactChecklistProps {
  /** In the month's own order; each section keeps it. */
  rows: CompactRow[];
  /** False when the filter hides paid expenses, so there's no Paid section. */
  showsPaid: boolean;
  /** Shown under Still due, in its column (e.g. loans still owed). */
  afterDue?: ReactNode;
  /** Shown under Paid, in its column (e.g. loans paid back). */
  afterPaid?: ReactNode;
}

/**
 * The month as a checklist, split into Still due and Paid: side by side on wide screens,
 * one after the other on phones. Ticking a row marks it paid at once and slides it to the
 * other section; if saving fails it slides back and says so.
 */
export function CompactChecklist({
  rows,
  showsPaid,
  afterDue,
  afterPaid,
}: CompactChecklistProps) {
  const [shownRows, showPaidChange] = useOptimistic(rows, withPaidChange);
  const [, startTransition] = useTransition();
  const showToast = useToast();
  const containerRef = useRef<HTMLDivElement>(null);
  const captureBeforeMove = useMoveAnimation(containerRef);
  const sections = SECTIONS.filter((section) => showsPaid || !section.paid);

  function toggle(row: CompactRow) {
    const { id, name } = row.expense;
    const paid = !row.paid;
    captureBeforeMove();
    startTransition(async () => {
      showPaidChange({ expenseId: id, paid });
      const result = paid ? await markPaid(id) : await markUnpaid(id);
      if (!result.ok) {
        showToast({
          message: result.formError ?? `Couldn't update “${name}”.`,
        });
      }
    });
  }

  return (
    <div
      ref={containerRef}
      className={`border-border bg-surface flex flex-col rounded-[18px] border px-2 py-1 md:grid md:items-start md:gap-4 md:border-0 md:bg-transparent md:p-0 ${sections.length > 1 ? "md:grid-cols-2" : ""}`}
    >
      {sections.map((section) => {
        const sectionRows = shownRows.filter(
          (row) => row.paid === section.paid,
        );
        // Each column holds its section and whatever belongs under it.
        return (
          <div key={section.title} className="flex flex-col md:gap-4">
            <section className="md:border-border md:bg-surface md:rounded-[18px] md:border md:px-2 md:py-1">
              <h3 className="text-muted px-2 pt-2.5 pb-1 text-xs font-semibold">
                {section.title}{" "}
                <span className="font-medium">· {sectionRows.length}</span>
              </h3>
              {sectionRows.length === 0 ? (
                <p className="text-muted px-2 pt-1 pb-3 text-sm">
                  {section.emptyMessage}
                </p>
              ) : (
                <ul
                  aria-label={section.title}
                  className="divide-surface-muted flex flex-col divide-y"
                >
                  {sectionRows.map((row) => (
                    <ChecklistRow
                      key={row.expense.id}
                      row={row}
                      onToggle={() => toggle(row)}
                    />
                  ))}
                </ul>
              )}
            </section>
            {section.paid ? afterPaid : afterDue}
          </div>
        );
      })}
    </div>
  );
}

function ChecklistRow({
  row,
  onToggle,
}: {
  row: CompactRow;
  onToggle: () => void;
}) {
  const { expense, paid } = row;
  return (
    <li
      {...{ [MOVE_KEY_ATTRIBUTE]: expense.id }}
      className="bg-surface relative flex min-h-[46px] items-center gap-1 pr-1.5 pl-1"
    >
      <PaidCheck expenseName={expense.name} paid={paid} onToggle={onToggle} />
      <EditExpenseButton
        expense={expense}
        className="hover:bg-surface-muted/60 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left transition-colors"
      >
        <span
          className={`min-w-0 truncate text-[15px] font-medium ${paid ? "text-ink-soft" : "text-ink"}`}
        >
          <span className="sr-only">
            {expenseCategoryLabel(expense.category)}:{" "}
          </span>
          {expense.name}
        </span>
        {row.carriedFromLabel ? (
          <CarriedTag label={row.carriedFromLabel} />
        ) : null}
        <span className="flex-1" />
        <span
          className={`shrink-0 text-xs ${paid ? "text-muted" : "text-attention font-medium"}`}
        >
          {!paid && row.pastDue ? `Overdue · ${row.dateLabel}` : row.dateLabel}
        </span>
        <span
          className={`min-w-[4.75rem] shrink-0 text-right text-[15px] font-semibold tabular-nums ${paid ? "text-ink-soft" : "text-ink"}`}
        >
          {row.amountLabel}
        </span>
      </EditExpenseButton>
    </li>
  );
}
