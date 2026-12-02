"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { CURRENT_MONTH_ATTRIBUTE } from "./current-month-marker";

/** Centers the current month's column in the board, if the board shows it. */
function scrollToCurrentMonth(board: HTMLElement, behavior: ScrollBehavior) {
  const column = board.querySelector<HTMLElement>(
    `[${CURRENT_MONTH_ATTRIBUTE}]`,
  );
  if (!column) {
    return;
  }
  const left =
    column.offsetLeft -
    board.offsetLeft -
    (board.clientWidth - column.offsetWidth) / 2;
  if (behavior === "smooth") {
    board.scrollTo({ left, behavior });
  } else {
    board.scrollLeft = left;
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface YearBoardProps {
  id: string;
  /** The phone's row of month chips, scrolled to the current month too. */
  chipsId: string;
  label: string;
  children: ReactNode;
}

/**
 * The sideways-scrolling row of month columns. The columns render on the server; this
 * only opens the board at the current month, before the first paint, so it never jumps.
 * On phones the board snaps to one month at a time.
 */
export function YearBoard({ id, chipsId, label, children }: YearBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (boardRef.current) {
      scrollToCurrentMonth(boardRef.current, "instant");
    }
    const chips = document.getElementById(chipsId);
    const currentChip = chips?.querySelector<HTMLElement>(
      '[aria-current="date"]',
    );
    if (chips && currentChip) {
      chips.scrollLeft =
        currentChip.offsetLeft -
        chips.offsetLeft -
        (chips.clientWidth - currentChip.offsetWidth) / 2;
    }
  }, [chipsId]);

  return (
    <div
      ref={boardRef}
      id={id}
      role="region"
      aria-label={label}
      // Scrollable regions must be reachable with the keyboard. Its focus ring is a soft
      // one inset into the board: a hard outline around the full-width board reads as a
      // stray border. `relative` keeps absolutely positioned bits in the columns
      // (screen-reader labels) from stretching the whole page sideways.
      tabIndex={0}
      className="focus-visible:outline-accent/40 relative flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] items-start gap-4 overflow-x-auto overscroll-x-contain rounded-3xl px-4 pt-1 pb-6 focus-visible:-outline-offset-4 md:snap-none md:[scrollbar-width:auto] md:px-10"
    >
      {children}
    </div>
  );
}

/** Brings the current month back into view after scrolling away from it. */
export function JumpToCurrentMonth({
  boardId,
  className,
}: {
  boardId: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        const board = document.getElementById(boardId);
        if (board) {
          scrollToCurrentMonth(
            board,
            prefersReducedMotion() ? "instant" : "smooth",
          );
        }
      }}
      className={className}
    >
      Jump to this month
    </button>
  );
}
