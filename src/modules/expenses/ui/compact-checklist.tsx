"use client";

import { ChevronDown } from "lucide-react";
import {
  useMemo,
  useOptimistic,
  useRef,
  useTransition,
  type ReactNode,
} from "react";
import { formatCount } from "@/shared/lib/count";
import { createDateFormatter, type DateFormatter } from "@/shared/lib/date";
import { createMoneyFormatter, type MoneyFormatter } from "@/shared/lib/money";
import {
  MOVE_KEY_ATTRIBUTE,
  useMoveAnimation,
} from "@/shared/ui/use-move-animation";
import { useToast } from "@/shared/ui/toast";
import { markPaid, markUnpaid } from "../application/expense-actions";
import { expenseCategoryLabel } from "../domain/categories";
import type { Expense } from "../domain/expense";
import { groupSameExpenses } from "../domain/same-expenses";
import { CarriedTag } from "./carried-tag";
import { EditExpenseButton } from "./expense-editor";
import { PaidCheck } from "./paid-check";
import {
  formatSameGroup,
  sameGroupEntriesKey,
  type SameGroupLabelsByEntries,
} from "./same-group-labels";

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
  /** Each group of the same expense's total and dates, as the server formatted them. */
  groupLabels: SameGroupLabelsByEntries;
  /** To format a group's labels when a tick changes its entries before the server answers. */
  currency: string;
  locale: string;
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
  groupLabels,
  currency,
  locale,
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
  const formatters = useMemo(
    () => ({
      money: createMoneyFormatter(currency, locale),
      dates: createDateFormatter(locale),
    }),
    [currency, locale],
  );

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
                  {groupSameExpenses(sectionRows, (row) => row.expense).map(
                    (entry) =>
                      entry.kind === "single" ? (
                        <ChecklistRow
                          key={entry.item.expense.id}
                          row={entry.item}
                          onToggle={() => toggle(entry.item)}
                        />
                      ) : (
                        <ChecklistGroup
                          key={entry.key}
                          groupKey={entry.key}
                          rows={entry.items}
                          serverLabels={groupLabels}
                          formatters={formatters}
                          onToggle={toggle}
                        />
                      ),
                  )}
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

interface ChecklistFormatters {
  money: MoneyFormatter;
  dates: DateFormatter;
}

/**
 * Entries for the same thing (e.g. three payments to Father) as one row with their
 * total, opening onto each entry, which keeps its own tick. A native disclosure, so it
 * stays open or closed while rows are ticked around it.
 */
function ChecklistGroup({
  groupKey,
  rows,
  serverLabels,
  formatters,
  onToggle,
}: {
  groupKey: string;
  rows: CompactRow[];
  serverLabels: SameGroupLabelsByEntries;
  formatters: ChecklistFormatters;
  onToggle: (row: CompactRow) => void;
}) {
  const first = rows[0]!;
  const { name, category } = first.expense;
  const paid = first.paid;
  const expenses = rows.map((row) => row.expense);
  const { amountLabel, rangeLabel: range } =
    serverLabels[sameGroupEntriesKey(expenses)] ??
    formatSameGroup(expenses, formatters.money, formatters.dates);
  const count = formatCount(rows.length, "payment", "payments");
  const overdue = !paid && rows.some((row) => row.pastDue);

  return (
    <li
      {...{ [MOVE_KEY_ATTRIBUTE]: `same:${groupKey}` }}
      className="bg-surface"
    >
      <details className="group/same @container">
        <summary className="hover:bg-surface-muted/60 group-open/same:bg-surface-muted/40 flex min-h-[46px] cursor-pointer list-none items-center gap-1 rounded-xl pr-1.5 pl-1 transition-colors [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden="true"
            className="-ml-1.5 flex size-11 shrink-0 items-center justify-center"
          >
            <span className="bg-surface-muted text-ink flex size-[22px] items-center justify-center rounded-full">
              <ChevronDown className="size-3.5 transition-transform group-open/same:rotate-180 motion-reduce:transition-none" />
            </span>
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-2 px-2">
            <span className="text-ink min-w-0 truncate text-[15px] font-semibold">
              <span className="sr-only">
                {expenseCategoryLabel(category)}:{" "}
              </span>
              {name}
            </span>
            <span className="bg-surface-muted text-ink-soft shrink-0 rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums">
              <span aria-hidden="true">×{rows.length}</span>
              <span className="sr-only">{count}</span>
            </span>
            <span className="flex-1" />
            {/* The dates are dropped where the list is narrow, so the name and total keep their room; "Overdue" never is. */}
            <span
              className={`shrink-0 text-xs ${paid ? "text-muted" : "text-attention font-medium"}`}
            >
              {overdue ? (
                <>
                  Overdue<span className="hidden @sm:inline"> · {range}</span>
                </>
              ) : (
                <span className="hidden @sm:inline">{range}</span>
              )}
            </span>
            <span className="text-ink min-w-[4.75rem] shrink-0 text-right text-[15px] font-bold tabular-nums">
              {amountLabel}
            </span>
          </span>
        </summary>
        {/* The guide line sits under the arrow's centre (20px in) and stops short of both ends. */}
        <ul
          aria-label={`${name}, ${count}`}
          className="motion-safe:animate-page-enter before:bg-border relative mb-1.5 ml-[19px] flex flex-col py-1 pl-2 before:pointer-events-none before:absolute before:top-2 before:bottom-2 before:left-0 before:w-0.5 before:rounded-full"
        >
          {rows.map((row) => (
            <GroupedChecklistRow
              key={row.expense.id}
              row={row}
              onToggle={() => onToggle(row)}
            />
          ))}
        </ul>
      </details>
    </li>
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

/** A row inside a group: the name is on the group's row, so it leads with its date. */
function GroupedChecklistRow({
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
      className="relative flex min-h-11 items-center gap-1 pr-1.5 pl-1"
    >
      <PaidCheck
        expenseName={`${expense.name}, ${row.dateLabel},`}
        paid={paid}
        onToggle={onToggle}
        small
      />
      <EditExpenseButton
        expense={expense}
        className="hover:bg-surface-muted/60 flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left transition-colors"
      >
        <span className="text-ink-soft shrink-0 text-sm font-medium">
          <span className="sr-only">{expense.name}, </span>
          {row.dateLabel}
        </span>
        <span className="text-muted min-w-0 truncate text-xs">
          {expense.recurringExpenseId ? "Recurring" : "One-time"}
        </span>
        {row.carriedFromLabel ? (
          <CarriedTag label={row.carriedFromLabel} />
        ) : null}
        <span className="flex-1" />
        {!paid && row.pastDue ? (
          <span className="text-attention shrink-0 text-xs font-medium">
            Overdue
          </span>
        ) : null}
        <span className="text-ink-soft min-w-[4.75rem] shrink-0 text-right text-sm font-semibold tabular-nums">
          {row.amountLabel}
        </span>
      </EditExpenseButton>
    </li>
  );
}
