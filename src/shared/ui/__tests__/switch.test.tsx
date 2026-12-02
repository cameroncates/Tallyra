import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Switch } from "../switch";

describe("Switch", () => {
  it("is named by its title and described by its hint", () => {
    render(<Switch label="Repeat monthly" hint="Every month on the 13th." />);

    const toggle = screen.getByRole("switch", { name: "Repeat monthly" });
    expect(toggle).toHaveAccessibleDescription("Every month on the 13th.");
  });

  it("toggles when its row is clicked", async () => {
    render(<Switch label="Paid" />);

    await userEvent.click(screen.getByText("Paid"));

    expect(screen.getByRole("switch", { name: "Paid" })).toBeChecked();
  });
});
