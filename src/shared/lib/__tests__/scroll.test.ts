import { describe, expect, it } from "vitest";
import { keepInView } from "../scroll";

function box(element: HTMLElement, size: Record<string, number>) {
  for (const [key, value] of Object.entries(size)) {
    Object.defineProperty(element, key, { configurable: true, value });
  }
  return element;
}

function setup(scrollTop: number, itemTop: number) {
  const container = box(document.createElement("ul"), {
    offsetTop: 50,
    clientHeight: 200,
  });
  container.scrollTop = scrollTop;
  const item = box(document.createElement("li"), {
    offsetTop: 50 + itemTop,
    offsetHeight: 44,
  });
  return { container, item };
}

describe("keepInView", () => {
  it("scrolls down just enough to show an item below the visible area", () => {
    const { container, item } = setup(0, 300);
    keepInView(container, item);
    expect(container.scrollTop).toBe(300 + 44 - 200);
  });

  it("scrolls up to an item above the visible area", () => {
    const { container, item } = setup(400, 100);
    keepInView(container, item);
    expect(container.scrollTop).toBe(100);
  });

  it("leaves the scroll alone when the item is already visible", () => {
    const { container, item } = setup(100, 150);
    keepInView(container, item);
    expect(container.scrollTop).toBe(100);
  });
});
