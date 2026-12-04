"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { markPaid, markUnpaid } from "../application/expense-actions";

type Status = "idle" | "done" | "failed";
type MarkAs = "paid" | "unpaid";

const MODES: Readonly<
  Record<
    MarkAs,
    {
      save: typeof markPaid;
      labels: Record<Status, string>;
      doneLabel: (name: string) => string;
      className: string;
    }
  >
> = {
  paid: {
    save: markPaid,
    labels: { idle: "Mark paid", done: "Paid", failed: "Try again" },
    doneLabel: (name) => `${name} marked paid`,
    className:
      "border-accent text-accent hover:bg-accent-soft data-[status=done]:bg-accent data-[status=done]:text-on-accent",
  },
  // Quieter than "Mark paid": undoing a payment is the rarer, secondary action.
  unpaid: {
    save: markUnpaid,
    labels: { idle: "Mark unpaid", done: "Unpaid", failed: "Try again" },
    doneLabel: (name) => `${name} marked unpaid`,
    className:
      "border-border text-ink-soft hover:bg-surface-muted data-[status=done]:bg-surface-muted",
  },
};

interface MarkPaidButtonProps {
  expenseId: string;
  expenseName: string;
  /** Which way the tap moves the expense; "paid" unless it's already paid. */
  markAs?: MarkAs;
}

/**
 * Marks an expense paid (or back to unpaid) in one tap. It shows the result straight
 * away while the server saves and the month refreshes (moving the row to the other
 * group); if saving fails, it offers to try again.
 */
export function MarkPaidButton({
  expenseId,
  expenseName,
  markAs = "paid",
}: MarkPaidButtonProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [isPending, startTransition] = useTransition();
  const mode = MODES[markAs];

  function handleClick() {
    setStatus("done");
    startTransition(async () => {
      const result = await mode.save(expenseId);
      if (!result.ok) {
        setStatus("failed");
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending || status === "done"}
      aria-label={
        status === "done"
          ? mode.doneLabel(expenseName)
          : `Mark ${expenseName} ${markAs}`
      }
      data-status={status}
      // The pill is small to match the row; the invisible ::before grows the tap area to 44px.
      className={`${mode.className} data-[status=failed]:border-attention data-[status=failed]:text-attention relative inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 disabled:cursor-default`}
    >
      {status === "done" ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : null}
      {mode.labels[status]}
    </button>
  );
}
