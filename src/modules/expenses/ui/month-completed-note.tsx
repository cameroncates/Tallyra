import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

/** Marks a completed month next to its name. */
export function CompletedBadge() {
  return (
    <span className="bg-accent-soft text-accent inline-flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-2 text-[13px] font-semibold">
      <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      Completed
    </span>
  );
}

interface MonthCompletedNoteProps {
  /** e.g. "Dec 28". */
  completedOn: string;
  /** What completing carried, e.g. "3 unpaid expenses ($412.10) moved to January." */
  carried: string;
  nextMonthName: string;
  nextMonthHref: string;
}

/** Says when a month was completed and what moved on, with a way to follow it. */
export function MonthCompletedNote({
  completedOn,
  carried,
  nextMonthName,
  nextMonthHref,
}: MonthCompletedNoteProps) {
  return (
    <div className="border-border bg-surface flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border py-2 pr-2 pl-4">
      <span className="bg-accent-soft text-accent flex size-8 shrink-0 items-center justify-center rounded-[10px]">
        <ArrowRight className="size-[17px]" aria-hidden="true" />
      </span>
      <p className="text-ink-soft min-w-0 flex-1 py-1.5 text-sm">
        Completed on {completedOn}.{" "}
        <strong className="text-ink font-semibold">{carried}</strong>
      </p>
      <Link
        href={nextMonthHref}
        className="text-accent hover:bg-accent-soft flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors"
      >
        Go to {nextMonthName}
      </Link>
    </div>
  );
}
