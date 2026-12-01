"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * A modal panel: a bottom sheet on phones, a centered dialog from `md` up.
 * Built on the native `<dialog>`, which brings the focus trap, Escape, inert background
 * and top layer for free. Opening and closing animate in CSS (`@starting-style` plus
 * discrete transitions), so the content stays mounted while it animates out.
 * Focus goes to the element marked `data-autofocus`, or the first focusable one.
 */
export function Sheet({ open, onClose, title, children }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape: let React state drive the close so it stays the single source of truth.
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on the backdrop.
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="bg-surface text-ink border-border backdrop:bg-scrim ease-emphasized m-0 mt-auto max-h-[92dvh] w-full max-w-none translate-y-full overflow-y-auto overscroll-contain rounded-t-[22px] border p-0 shadow-xl transition-[translate,opacity,overlay,display] transition-discrete duration-300 backdrop:opacity-0 backdrop:transition-[opacity,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:translate-y-0 open:backdrop:opacity-100 motion-reduce:transition-none motion-reduce:backdrop:transition-none md:m-auto md:max-w-lg md:translate-y-3 md:rounded-[22px] md:opacity-0 md:open:translate-y-0 md:open:opacity-100 starting:open:translate-y-full starting:open:backdrop:opacity-0 md:starting:open:translate-y-3 md:starting:open:opacity-0"
    >
      <div className="flex flex-col gap-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <header className="flex items-center justify-between gap-4">
          <h2
            id={titleId}
            className="font-display text-xl font-semibold tracking-tight"
          >
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="text-ink-soft hover:bg-surface-muted -mr-2 flex size-11 items-center justify-center rounded-xl transition-colors"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
