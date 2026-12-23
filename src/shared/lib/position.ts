interface Box {
  top: number;
  left: number;
  bottom: number;
  /** Needed only to line the panel up with the anchor's right edge. */
  right?: number;
}

interface Size {
  width: number;
  height: number;
}

/**
 * Where a floating panel goes next to the element that opened it: below when it fits,
 * otherwise on whichever side has more room, always kept inside the viewport. `align`
 * lines its left edge up with the anchor's ("start") or its right edge ("end").
 */
export function placeNextTo({
  anchor,
  panel,
  viewport,
  gap = 8,
  margin = 8,
  align = "start",
}: {
  anchor: Box;
  panel: Size;
  viewport: Size;
  gap?: number;
  margin?: number;
  align?: "start" | "end";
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
  const preferredLeft =
    align === "end" && anchor.right !== undefined
      ? anchor.right - panel.width
      : anchor.left;
  const left = Math.min(
    Math.max(preferredLeft, margin),
    Math.max(margin, viewport.width - panel.width - margin),
  );

  return { top, left, side };
}
