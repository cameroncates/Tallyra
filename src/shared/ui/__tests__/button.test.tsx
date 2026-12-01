import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Button, buttonClassName } from "../button";
import { SubmitButton } from "../submit-button";

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Save</Button>);

    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
      "type",
      "button",
    );
  });

  it("appends extra classes to the variant styles", () => {
    const className = buttonClassName("secondary", "w-full");

    expect(className).toContain("border-border");
    expect(className.endsWith("w-full")).toBe(true);
  });
});

// An action that never settles keeps the form pending for the whole test.
const neverSettlingAction = () => new Promise<void>(() => {});

function PendingForm() {
  return (
    <form action={neverSettlingAction}>
      <SubmitButton pendingChildren="Saving…">Save</SubmitButton>
    </form>
  );
}

describe("SubmitButton", () => {
  it("disables itself and shows the pending label while the form submits", async () => {
    render(<PendingForm />);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    const button = await screen.findByRole("button", { name: "Saving…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
