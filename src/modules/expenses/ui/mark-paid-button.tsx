"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { markPaid } from "../application/expense-actions";

type Status = "idle" | "paid" | "failed";

const LABELS: Readonly<Record<Status, string>> = {
  idle: "Mark paid",
  paid: "Paid",
  failed: "Try again",
};

interface MarkPaidButtonProps {
  expenseId: string;
  expenseName: string;
}

/**
 * Marks an unpaid expense paid in one tap. It shows "Paid" straight away while the
 * server saves and the month refreshes (moving the row to "Paid"); if saving fails,
 * it offers to try again.
 */
export function MarkPaidButton({
  expenseId,
  expenseName,
}: MarkPaidButtonProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setStatus("paid");
    startTransition(async () => {
      const result = await markPaid(expenseId);
      if (!result.ok) {
        setStatus("failed");
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending || status === "paid"}
      aria-label={
        status === "paid"
          ? `${expenseName} marked paid`
          : `Mark ${expenseName} paid`
      }
      data-status={status}
      // The pill is small to match the row; the invisible ::before grows the tap area to 44px.
      className="border-accent text-accent hover:bg-accent-soft data-[status=paid]:bg-accent data-[status=paid]:text-on-accent data-[status=failed]:border-attention data-[status=failed]:text-attention relative inline-flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition-colors before:absolute before:-inset-x-1 before:-inset-y-2 disabled:cursor-default"
    >
      {status === "paid" ? (
        <Check className="size-3.5" aria-hidden="true" />
      ) : null}
      {LABELS[status]}
    </button>
  );
}
