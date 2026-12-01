"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

/** Where the menu opens relative to its trigger. */
export type MenuPlacement = "above-stretch" | "below-end";

const PLACEMENT_CLASS_NAMES: Record<MenuPlacement, string> = {
  "above-stretch": "inset-x-0 bottom-full mb-2 origin-bottom",
  "below-end": "right-0 top-full mt-2 w-64 origin-top-right",
};

interface MenuProps {
  /** Content of the trigger button. */
  trigger: ReactNode;
  /** Accessible name of the trigger, needed when its content isn't descriptive text. */
  triggerLabel?: string;
  triggerClassName?: string;
  placement: MenuPlacement;
  /** Menu items: each needs `role="menuitem"`; style them with the "menu-item" button variant. */
  children: ReactNode;
}

function getMenuItems(menu: HTMLElement | null): HTMLElement[] {
  return menu
    ? Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"]'))
    : [];
}

/**
 * A trigger button with a pop-up menu. Only open/close state lives here; the items are
 * passed in as children, so they can be Server Components (e.g. a sign-out form).
 * Closes on Escape, on a click outside and when focus leaves; arrow keys move between items.
 */
export function Menu({
  trigger,
  triggerLabel,
  triggerClassName,
  placement,
  children,
}: MenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((options?: { restoreFocus?: boolean }) => {
    setIsOpen(false);
    if (options?.restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    getMenuItems(menuRef.current)[0]?.focus();

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        close();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, close]);

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close({ restoreFocus: true });
      return;
    }

    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }

    event.preventDefault();
    const items = getMenuItems(menuRef.current);
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    items.at((currentIndex + step) % items.length)?.focus();
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          close();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen((open) => !open)}
        className={triggerClassName}
      >
        {trigger}
      </button>

      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-orientation="vertical"
        data-open={isOpen}
        // Stays mounted so it can animate out; inert + aria-hidden keep it unreachable while closed.
        inert={!isOpen}
        aria-hidden={!isOpen}
        onKeyDown={handleMenuKeyDown}
        className={`border-border bg-surface ease-emphasized invisible absolute z-30 scale-95 rounded-[14px] border p-1.5 opacity-0 shadow-lg transition-[opacity,scale,visibility] duration-150 data-[open=true]:visible data-[open=true]:scale-100 data-[open=true]:opacity-100 motion-reduce:transition-none ${PLACEMENT_CLASS_NAMES[placement]}`}
      >
        {children}
      </div>
    </div>
  );
}
