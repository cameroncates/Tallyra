import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Menu } from "../menu";

function renderMenu() {
  return render(
    <>
      <Menu trigger="Account" placement="below-end">
        <button type="button" role="menuitem">
          Profile
        </button>
        <button type="button" role="menuitem">
          Sign out
        </button>
      </Menu>
      <button type="button">Outside</button>
    </>,
  );
}

function getTrigger() {
  return screen.getByRole("button", { name: "Account" });
}

describe("Menu", () => {
  it("starts closed, with its items hidden from assistive technology", () => {
    renderMenu();

    expect(getTrigger()).toHaveAttribute("aria-expanded", "false");
    expect(getTrigger()).toHaveAttribute("aria-haspopup", "menu");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("opens on click and moves focus to the first item", async () => {
    renderMenu();

    await userEvent.click(getTrigger());

    expect(getTrigger()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toBeVisible();
    expect(screen.getByRole("menuitem", { name: "Profile" })).toHaveFocus();
  });

  it("moves between items with the arrow keys, wrapping around", async () => {
    renderMenu();
    await userEvent.click(getTrigger());

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Profile" })).toHaveFocus();

    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Sign out" })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    renderMenu();
    await userEvent.click(getTrigger());

    await userEvent.keyboard("{Escape}");

    expect(getTrigger()).toHaveAttribute("aria-expanded", "false");
    expect(getTrigger()).toHaveFocus();
  });

  it("closes when clicking outside", async () => {
    renderMenu();
    await userEvent.click(getTrigger());

    await userEvent.click(screen.getByRole("button", { name: "Outside" }));

    expect(getTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("toggles closed when the trigger is clicked again", async () => {
    renderMenu();
    await userEvent.click(getTrigger());

    await userEvent.click(getTrigger());

    expect(getTrigger()).toHaveAttribute("aria-expanded", "false");
  });
});
