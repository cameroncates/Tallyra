"use client";

import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import { emphasizedEasing, prefersReducedMotion } from "@/shared/lib/motion";

/** Marks an element whose moves are animated; its value must be unique in the container. */
export const MOVE_KEY_ATTRIBUTE = "data-move-key";

const MOVE_DURATION_MS = 280;

interface Offset {
  x: number;
  y: number;
}

/** Where each marked element sits, relative to the container so page scrolling doesn't count. */
function measure(container: HTMLElement): Map<string, Offset> {
  const origin = container.getBoundingClientRect();
  const offsets = new Map<string, Offset>();
  container
    .querySelectorAll<HTMLElement>(`[${MOVE_KEY_ATTRIBUTE}]`)
    .forEach((element) => {
      const key = element.getAttribute(MOVE_KEY_ATTRIBUTE);
      if (key === null) {
        return;
      }
      const box = element.getBoundingClientRect();
      // Hidden (e.g. inside a closed disclosure): it has no place to slide from or to.
      if (box.width === 0 && box.height === 0) {
        return;
      }
      offsets.set(key, { x: box.left - origin.left, y: box.top - origin.top });
    });
  return offsets;
}

/**
 * Glides elements to their new place when a change moves them, even into another list
 * (the FLIP technique). Call the returned function just before the change; after React
 * commits it, each moved element starts at its old place and slides to the new one, before
 * the browser paints, so nothing jumps.
 */
export function useMoveAnimation(
  containerRef: RefObject<HTMLElement | null>,
): () => void {
  const before = useRef<Map<string, Offset> | null>(null);

  const captureBeforeMove = useCallback(() => {
    const container = containerRef.current;
    before.current =
      container && !prefersReducedMotion() ? measure(container) : null;
  }, [containerRef]);

  // Runs after every commit, but only acts on the one that follows a capture.
  useLayoutEffect(() => {
    const previous = before.current;
    const container = containerRef.current;
    if (!previous || !container) {
      return;
    }
    before.current = null;

    const easing = emphasizedEasing();
    const now = measure(container);
    container
      .querySelectorAll<HTMLElement>(`[${MOVE_KEY_ATTRIBUTE}]`)
      .forEach((element) => {
        const key = element.getAttribute(MOVE_KEY_ATTRIBUTE);
        const from = key === null ? undefined : previous.get(key);
        const to = key === null ? undefined : now.get(key);
        if (!from || !to || typeof element.animate !== "function") {
          return;
        }
        const deltaX = from.x - to.x;
        const deltaY = from.y - to.y;
        if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) {
          return;
        }
        element.animate(
          [
            { transform: `translate(${deltaX}px, ${deltaY}px)` },
            { transform: "none" },
          ],
          { duration: MOVE_DURATION_MS, easing },
        );
      });
  });

  return captureBeforeMove;
}
