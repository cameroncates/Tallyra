interface Box {
  top: number;
  left: number;
  bottom: number;
}

interface Size {
  width: number;
  height: number;
}

/**
 * Where a floating panel goes next to the element that opened it: below when it fits,
 * otherwise on whichever side has more room, always kept inside the viewport.
 */
export function placeNextTo({
  anchor,
  panel,
  viewport,
  gap = 8,
  margin = 8,
}: {
  anchor: Box;
  panel: Size;
  viewport: Size;
  gap?: number;
  margin?: number;
}): { top: number; left: number; side: "below" | "above" } {
  const roomBelow = viewport.height - anchor.bottom - gap - margin;
  const roomAbove = anchor.top - gap - margin;
  const side =
    panel.height <= roomBelow || roomBelow >= roomAbove ? "below" : "above";

  const preferredTop =
    side === "below" ? anchor.bottom + gap : anchor.top - gap - panel.height;
  const top = Math.min(
    Math.max(preferredTop, margin),
    Math.max(margin, viewport.height - panel.height - margin),
  );
  const left = Math.min(
    Math.max(anchor.left, margin),
    Math.max(margin, viewport.width - panel.width - margin),
  );

  return { top, left, side };
}
