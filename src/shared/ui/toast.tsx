"use client";

import { X } from "lucide-react";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

interface ToastOptions {
  message: string;
  /** One quick follow-up, e.g. "Undo". */
  action?: { label: string; onAction: () => void };
}

interface ActiveToast extends ToastOptions {
  id: number;
}

/** How long a toast stays: long enough to read it and reach "Undo". */
const TOAST_DURATION_MS = 6000;

const ToastContext = createContext<((toast: ToastOptions) => void) | null>(
  null,
);

/** Shows a short message, optionally with one action such as "Undo". */
export function useToast(): (toast: ToastOptions) => void {
  const show = use(ToastContext);
  if (!show) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return show;
}

/**
 * Hosts one toast at a time above the page (and above the phone tab bar). A new toast
 * replaces the current one. The region is a polite live region, so screen readers
 * announce each message without interrupting.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const show = useCallback((options: ToastOptions) => {
    setToast({ ...options, id: Date.now() });
  }, []);
  const dismiss = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(dismiss, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 md:bottom-6"
      >
        {toast ? (
          <div
            key={toast.id}
            className="bg-ink text-surface animate-page-enter pointer-events-auto flex max-w-md items-center gap-1 rounded-2xl py-1.5 pr-1.5 pl-4 text-sm shadow-lg motion-reduce:animate-none"
          >
            <span className="py-2">{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  toast.action?.onAction();
                }}
                className="hover:bg-surface/15 ml-2 min-h-11 rounded-xl px-3 font-semibold underline-offset-2 hover:underline"
              >
                {toast.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={dismiss}
              className="hover:bg-surface/15 flex size-11 items-center justify-center rounded-xl"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}
