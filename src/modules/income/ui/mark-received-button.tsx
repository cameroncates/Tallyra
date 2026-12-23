"use client";

import { Check } from "lucide-react";
import { useState, useTransition } from "react";
import { markNotReceived, markReceived } from "../application/income-actions";

type Status = "idle" | "done" | "failed";
type MarkAs = "received" | "notReceived";

const MODES: Readonly<
  Record<
    MarkAs,
    {
      save: typeof markReceived;
      labels: Record<Status, string>;
      label: (name: string) => string;
      doneLabel: (name: string) => string;
      className: string;
    }
  >
> = {
  received: {
    save: markReceived,
    labels: { idle: "Mark received", done: "Received", failed: "Try again" },
    label: (name) => `Mark ${name} received`,
    doneLabel: (name) => `${name} marked received`,
    className:
      "border-accent text-accent hover:bg-accent-soft data-[status=done]:bg-accent data-[status=done]:text-on-accent",
  },
  // Quieter than "Mark received": taking it back is the rarer, secondary action.
  notReceived: {
    save: markNotReceived,
    labels: { idle: "Not received", done: "Expected", failed: "Try again" },
    label: (name) => `Mark ${name} not received`,
    doneLabel: (name) => `${name} marked not received`,
    className:
      "border-border text-ink-soft hover:bg-surface-muted data-[status=done]:bg-surface-muted",
  },
};

interface MarkReceivedButtonProps {
  incomeId: string;
  incomeName: string;
  markAs: MarkAs;
}

/**
 * Marks income received (or back to expected) in one tap. It shows the result straight
 * away while the server saves and the month refreshes; if saving fails, it offers to
 * try again.
 */
export function MarkReceivedButton({
  incomeId,
  incomeName,
  markAs,
}: MarkReceivedButtonProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [isPending, startTransition] = useTransition();
  const mode = MODES[markAs];

  function handleClick() {
    setStatus("done");
    startTransition(async () => {
      const result = await mode.save(incomeId);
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
        status === "done" ? mode.doneLabel(incomeName) : mode.label(incomeName)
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
