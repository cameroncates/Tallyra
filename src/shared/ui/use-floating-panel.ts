"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { placeNextTo } from "@/shared/lib/position";

interface FloatingPanelOptions {
  isOpen: boolean;
  /** Closes the panel; `restoreFocus` returns focus to the trigger. */
  onClose: (options?: { restoreFocus?: boolean }) => void;
  triggerRef: RefObject<HTMLElement | null>;
  /** A `popover="manual"` element, so it renders in the top layer above everything. */
  panelRef: RefObject<HTMLElement | null>;
  /** Where focus goes when the panel opens. */
  initialFocus: (panel: HTMLElement) => HTMLElement | null;
  /** "end" lines the panel up with the trigger's right edge, for a trigger at the right. */
  align?: "start" | "end";
}

/**
 * Behaviour shared by floating panels (date picker, category picker): show the native
 * popover next to its trigger (below, or above when there's more room), keep it there
 * while the page or a sheet scrolls, and close it on Escape or a click outside.
 * Escape closes only the panel, never a sheet it was opened from.
 */
export function useFloatingPanel({
  isOpen,
  onClose,
  triggerRef,
  panelRef,
  initialFocus,
  align = "start",
}: FloatingPanelOptions): void {
  const isShown = useRef(false);
  // The latest callbacks, without re-running the effect when they change identity.
  const callbacks = useRef({ onClose, initialFocus });
  useLayoutEffect(() => {
    callbacks.current = { onClose, initialFocus };
  });

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    if (!isOpen) {
      if (isShown.current) {
        panel.hidePopover();
        isShown.current = false;
      }
      return;
    }

    function position() {
      const trigger = triggerRef.current;
      if (!trigger || !panel) {
        return;
      }
      const { top, left } = placeNextTo({
        anchor: trigger.getBoundingClientRect(),
        panel: { width: panel.offsetWidth, height: panel.offsetHeight },
        viewport: { width: window.innerWidth, height: window.innerHeight },
        align,
      });
      panel.style.top = `${top}px`;
      panel.style.left = `${left}px`;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!panel?.contains(target) && !triggerRef.current?.contains(target)) {
        callbacks.current.onClose();
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        callbacks.current.onClose({ restoreFocus: true });
      }
    }

    panel.showPopover();
    isShown.current = true;
    position();
    callbacks.current.initialFocus(panel)?.focus();

    document.addEventListener("pointerdown", handlePointerDown);
    panel.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", position);
    // Capture, so scrolling inside a sheet (not just the page) keeps it attached.
    window.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      panel.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [isOpen, panelRef, triggerRef, align]);
}

/**
 * The look of a floating panel, with its open/close animation. Needs `data-open`.
 * It doesn't scroll itself; long content (like a list) scrolls inside it.
 * Never add a display class (flex, grid…) to the popover element itself: it overrides
 * the browser's display:none, so the closed panel stays laid out, invisible, on top of
 * whatever is under it and swallows clicks. Put layout on a wrapper inside it.
 */
export const FLOATING_PANEL_CLASS_NAME =
  "bg-surface text-ink border-border ease-emphasized fixed inset-auto m-0 max-w-[calc(100vw-1rem)] overflow-visible origin-top scale-95 rounded-2xl border p-2 opacity-0 shadow-xl transition-[opacity,scale,overlay,display] transition-discrete duration-200 data-[open=true]:scale-100 data-[open=true]:opacity-100 motion-reduce:transition-none starting:data-[open=true]:scale-95 starting:data-[open=true]:opacity-0";
