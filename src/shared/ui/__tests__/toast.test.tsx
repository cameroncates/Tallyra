import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "../toast";

function Trigger({ onUndo }: { onUndo?: () => void }) {
  const showToast = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        showToast({
          message: "“Groceries” deleted",
          action: onUndo ? { label: "Undo", onAction: onUndo } : undefined,
        })
      }
    >
      Delete
    </button>
  );
}

function renderToast(onUndo?: () => void) {
  render(
    <ToastProvider>
      <Trigger onUndo={onUndo} />
    </ToastProvider>,
  );
}

describe("toast", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("announces the message politely", async () => {
    renderToast();

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("“Groceries” deleted");
  });

  it("runs its action and goes away", async () => {
    const onUndo = vi.fn();
    renderToast(onUndo);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("can be dismissed", async () => {
    renderToast();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("disappears on its own after a few seconds", () => {
    vi.useFakeTimers();
    renderToast();

    act(() => {
      screen.getByRole("button", { name: "Delete" }).click();
    });
    expect(screen.getByRole("status")).toHaveTextContent("deleted");

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
