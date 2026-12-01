import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Calendar } from "../calendar";

function renderCalendar({
  value = "2026-12-13",
  locale = "en-US",
}: { value?: string; locale?: string } = {}) {
  const onSelect = vi.fn();
  render(
    <Calendar
      value={value}
      onSelect={onSelect}
      today="2026-12-15"
      locale={locale}
    />,
  );
  return { onSelect };
}

function day(name: string) {
  return screen.getByRole("button", { name });
}

describe("Calendar", () => {
  it("shows the selected date's month, with the week starting where the locale starts it", () => {
    renderCalendar();

    const grid = screen.getByRole("grid", { name: "December 2026" });
    const weekdays = within(grid)
      .getAllByRole("columnheader")
      .map((header) => header.textContent);
    expect(weekdays[0]).toBe("Sun");
    expect(day("Sunday, December 13, 2026")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(day("Tuesday, December 15, 2026")).toHaveAttribute(
      "aria-current",
      "date",
    );
  });

  it("starts weeks on Monday in Germany", () => {
    renderCalendar({ locale: "de-DE" });

    expect(screen.getAllByRole("columnheader")[0]).toHaveTextContent("Mo");
  });

  it("makes only the selected day tabbable", () => {
    renderCalendar();

    const tabbable = screen
      .getAllByRole("button")
      .filter((button) => button.dataset.date && button.tabIndex === 0);
    expect(tabbable.map((button) => button.dataset.date)).toEqual([
      "2026-12-13",
    ]);
  });

  it("selects a day on click", async () => {
    const { onSelect } = renderCalendar();

    await userEvent.click(day("Monday, December 21, 2026"));

    expect(onSelect).toHaveBeenCalledWith("2026-12-21");
  });

  it("moves by day, week and month with the keyboard", async () => {
    renderCalendar();
    day("Sunday, December 13, 2026").focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(day("Monday, December 14, 2026")).toHaveFocus();

    await userEvent.keyboard("{ArrowDown}");
    expect(day("Monday, December 21, 2026")).toHaveFocus();

    await userEvent.keyboard("{Home}");
    expect(day("Sunday, December 20, 2026")).toHaveFocus();

    await userEvent.keyboard("{PageDown}");
    expect(
      screen.getByRole("grid", { name: "January 2027" }),
    ).toBeInTheDocument();
    expect(day("Wednesday, January 20, 2027")).toHaveFocus();
  });

  it("selects the focused day with Enter", async () => {
    const { onSelect } = renderCalendar();
    day("Sunday, December 13, 2026").focus();

    await userEvent.keyboard("{ArrowLeft}{Enter}");

    expect(onSelect).toHaveBeenCalledWith("2026-12-12");
  });

  it("pages between months with the arrow buttons", async () => {
    renderCalendar();

    await userEvent.click(
      screen.getByRole("button", { name: "Next month, January 2027" }),
    );

    expect(
      screen.getByRole("grid", { name: "January 2027" }),
    ).toBeInTheDocument();
  });

  it("jumps to today", async () => {
    const { onSelect } = renderCalendar();

    await userEvent.click(screen.getByRole("button", { name: "Today" }));

    expect(onSelect).toHaveBeenCalledWith("2026-12-15");
  });
});
