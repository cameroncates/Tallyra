import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom doesn't implement modal dialogs. This minimal stand-in toggles the `open`
// state the way browsers do; focus trapping and the top layer aren't simulated.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal ??= function showModal(
    this: HTMLDialogElement,
  ) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(
    this: HTMLDialogElement,
  ) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

// jsdom doesn't implement the Popover API, but it does hide closed popovers. This
// stand-in marks a shown popover with an attribute that a test-only style reveals.
if (typeof HTMLElement !== "undefined") {
  HTMLElement.prototype.showPopover ??= function showPopover(
    this: HTMLElement,
  ) {
    this.setAttribute("data-test-popover-open", "");
  };
  HTMLElement.prototype.hidePopover ??= function hidePopover(
    this: HTMLElement,
  ) {
    this.removeAttribute("data-test-popover-open");
  };
  const style = document.createElement("style");
  style.textContent =
    "[popover][data-test-popover-open] { display: block !important; }";
  document.head.append(style);
}

afterEach(() => {
  cleanup();
});
