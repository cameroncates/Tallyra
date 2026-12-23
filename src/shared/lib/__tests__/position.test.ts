import { describe, expect, it } from "vitest";
import { placeNextTo } from "../position";

const viewport = { width: 390, height: 844 };
const panel = { width: 320, height: 380 };

describe("placeNextTo", () => {
  it("opens below the field when there's room", () => {
    expect(
      placeNextTo({
        anchor: { top: 200, bottom: 244, left: 20 },
        panel,
        viewport,
      }),
    ).toEqual({ top: 252, left: 20, side: "below" });
  });

  it("opens above when the field is near the bottom", () => {
    expect(
      placeNextTo({
        anchor: { top: 700, bottom: 744, left: 20 },
        panel,
        viewport,
      }),
    ).toEqual({ top: 312, left: 20, side: "above" });
  });

  it("keeps the panel inside the right edge of the screen", () => {
    expect(
      placeNextTo({
        anchor: { top: 200, bottom: 244, left: 200 },
        panel,
        viewport,
      }).left,
    ).toBe(390 - 320 - 8);
  });

  it("stays on screen even when neither side fully fits", () => {
    const tiny = { width: 390, height: 300 };
    const placement = placeNextTo({
      anchor: { top: 120, bottom: 160, left: 20 },
      panel,
      viewport: tiny,
    });
    expect(placement.top).toBe(8);
  });

  it("lines its right edge up with the anchor's when asked", () => {
    expect(
      placeNextTo({
        anchor: { top: 200, bottom: 244, left: 300, right: 380 },
        panel,
        viewport: { width: 1280, height: 800 },
        align: "end",
      }).left,
    ).toBe(380 - 320);
  });

  it("still keeps an end-aligned panel inside the left edge", () => {
    expect(
      placeNextTo({
        anchor: { top: 200, bottom: 244, left: 20, right: 100 },
        panel,
        viewport,
        align: "end",
      }).left,
    ).toBe(8);
  });
});
