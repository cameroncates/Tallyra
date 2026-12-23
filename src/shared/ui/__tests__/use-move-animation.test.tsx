import { act, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MOVE_KEY_ATTRIBUTE, useMoveAnimation } from "../use-move-animation";

const ROW_HEIGHT = 40;

/** jsdom has no layout, so each row's box comes from its place in the list. */
function boxOf(element: Element): DOMRect {
  const index = Array.from(element.parentElement?.children ?? []).indexOf(
    element,
  );
  return new DOMRect(0, Math.max(index, 0) * ROW_HEIGHT, 100, ROW_HEIGHT);
}

function Rows({ initial }: { initial: string[] }) {
  const [rows, setRows] = useState(initial);
  const containerRef = useRef<HTMLUListElement>(null);
  const captureBeforeMove = useMoveAnimation(containerRef);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          captureBeforeMove();
          setRows((current) => [...current].reverse());
        }}
      >
        Reverse
      </button>
      <button type="button" onClick={() => setRows((current) => [...current])}>
        Rerender
      </button>
      <ul ref={containerRef}>
        {rows.map((row) => (
          <li key={row} {...{ [MOVE_KEY_ATTRIBUTE]: row }}>
            {row}
          </li>
        ))}
      </ul>
    </>
  );
}

function stubLayout() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return this.tagName === "LI" ? boxOf(this) : new DOMRect(0, 0, 100, 400);
    },
  );
  const animate = vi.fn<(this: Element, keyframes: Keyframe[]) => void>();
  Object.defineProperty(Element.prototype, "animate", {
    value: animate,
    configurable: true,
  });
  return animate;
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduce })),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (Element.prototype as { animate?: unknown }).animate;
});

describe("useMoveAnimation", () => {
  it("slides each moved element from its old place to its new one", () => {
    stubReducedMotion(false);
    const animate = stubLayout();
    render(<Rows initial={["first", "second", "third"]} />);

    act(() => screen.getByRole("button", { name: "Reverse" }).click());

    const moves = animate.mock.contexts.map((element, index) => [
      element.textContent,
      animate.mock.calls[index]![0][0]!.transform,
    ]);
    // "second" stays in the middle, so only the outer two move.
    expect(moves).toEqual([
      ["third", `translate(0px, ${2 * ROW_HEIGHT}px)`],
      ["first", `translate(0px, ${-2 * ROW_HEIGHT}px)`],
    ]);
  });

  it("leaves hidden elements alone, as they have no place to slide from", () => {
    stubReducedMotion(false);
    const animate = stubLayout();
    const layout = vi.mocked(Element.prototype.getBoundingClientRect);
    const visibleBox = layout.getMockImplementation()!;
    // "first" starts hidden (e.g. in a closed disclosure), so its box is empty there.
    layout.mockImplementation(function (this: Element) {
      return this.textContent === "first" &&
        this.previousElementSibling === null
        ? new DOMRect(0, 0, 0, 0)
        : visibleBox.call(this);
    });
    render(<Rows initial={["first", "second", "third"]} />);

    act(() => screen.getByRole("button", { name: "Reverse" }).click());

    expect(animate.mock.contexts.map((element) => element.textContent)).toEqual(
      ["third"],
    );
  });

  it("only animates the change that follows a capture", () => {
    stubReducedMotion(false);
    const animate = stubLayout();
    render(<Rows initial={["first", "second"]} />);

    act(() => screen.getByRole("button", { name: "Rerender" }).click());

    expect(animate).not.toHaveBeenCalled();
  });

  it("doesn't animate for people who prefer reduced motion", () => {
    stubReducedMotion(true);
    const animate = stubLayout();
    render(<Rows initial={["first", "second"]} />);

    act(() => screen.getByRole("button", { name: "Reverse" }).click());

    expect(animate).not.toHaveBeenCalled();
  });
});
