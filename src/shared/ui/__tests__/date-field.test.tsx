import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { DateField } from "../date-field";

function Field() {
  const [value, setValue] = useState("2026-12-13");
  return (
    <>
      <span id="due-label">Due date</span>
      <DateField
        id="due"
        labelId="due-label"
        value={value}
        onChange={setValue}
        today="2026-12-15"
        locale="en-US"
      />
      <button type="button">Elsewhere</button>
    </>
  );
}

function getField() {
  return screen.getByRole("button", { name: /^Due date/ });
}

describe("DateField", () => {
  it("is announced with its label and the chosen date", () => {
    render(<Field />);

    expect(getField()).toHaveAccessibleName("Due date Sun, Dec 13, 2026");
    expect(getField()).toHaveAttribute("aria-expanded", "false");
  });

  it("opens a floating calendar focused on the chosen day", async () => {
    render(<Field />);

    await userEvent.click(getField());

    expect(getField()).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("dialog", { name: "Choose a date" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sunday, December 13, 2026" }),
    ).toHaveFocus();
  });

  it("closes on Escape and returns focus to the field", async () => {
    render(<Field />);
    await userEvent.click(getField());

    await userEvent.keyboard("{Escape}");

    expect(getField()).toHaveAttribute("aria-expanded", "false");
    expect(getField()).toHaveFocus();
  });

  it("closes when clicking elsewhere", async () => {
    render(<Field />);
    await userEvent.click(getField());

    await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));

    expect(getField()).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when the field is clicked again", async () => {
    render(<Field />);
    await userEvent.click(getField());

    await userEvent.click(getField());

    expect(getField()).toHaveAttribute("aria-expanded", "false");
  });

  it("updates the field and closes when a day is chosen", async () => {
    render(<Field />);
    await userEvent.click(getField());

    await userEvent.click(
      screen.getByRole("button", { name: "Friday, December 25, 2026" }),
    );

    expect(getField()).toHaveAccessibleName("Due date Fri, Dec 25, 2026");
    expect(getField()).toHaveAttribute("aria-expanded", "false");
    expect(getField()).toHaveFocus();
  });
});
