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

  describe("choosing a month and year", () => {
    function title(name: RegExp) {
      return screen.getByRole("button", { name });
    }

    it("reaches January 2025 in three taps", async () => {
      const { onSelect } = renderCalendar();

      await userEvent.click(title(/^December 2026, choose month and year/));
      await userEvent.click(title(/^2026, choose year/));
      await userEvent.click(screen.getByRole("button", { name: "2025" }));
      await userEvent.click(
        screen.getByRole("button", { name: "January 2025" }),
      );

      expect(
        screen.getByRole("grid", { name: "January 2025" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Wednesday, January 1, 2025" }),
      ).toHaveFocus();
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("marks the selected and the current month", async () => {
      renderCalendar({ value: "2026-03-10" });

      await userEvent.click(title(/^March 2026, choose month and year/));

      expect(
        screen.getByRole("button", { name: "March 2026" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "March 2026" })).toHaveFocus();
      expect(
        screen.getByRole("button", { name: "December 2026" }),
      ).toHaveAttribute("aria-current", "true");
    });

    it("pages through years by the year and by twelve years", async () => {
      renderCalendar();
      await userEvent.click(title(/^December 2026, choose month and year/));

      await userEvent.click(
        screen.getByRole("button", { name: "Previous year, 2025" }),
      );
      expect(title(/^2025, choose year/)).toBeInTheDocument();

      await userEvent.click(title(/^2025, choose year/));
      expect(screen.getByText("2016–2027")).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Earlier years" }),
      );
      expect(screen.getByText("2004–2015")).toBeInTheDocument();
    });

    it("highlights the month being viewed, not the chosen date's month", async () => {
      renderCalendar();
      await userEvent.click(title(/^December 2026, choose month and year/));
      await userEvent.click(
        screen.getByRole("button", { name: "January 2026" }),
      );

      // Back to the month picker without choosing a day.
      await userEvent.click(title(/^January 2026, choose month and year/));

      expect(
        screen.getByRole("button", { name: "January 2026" }),
      ).toHaveAttribute("aria-pressed", "true");
      expect(
        screen.getByRole("button", { name: "December 2026" }),
      ).toHaveAttribute("aria-pressed", "false");
    });

    it("highlights the year being viewed, even after paging through years", async () => {
      renderCalendar();
      await userEvent.click(title(/^December 2026, choose month and year/));
      await userEvent.click(
        screen.getByRole("button", { name: "Next year, 2027" }),
      );
      await userEvent.click(title(/^2027, choose year/));

      expect(screen.getByRole("button", { name: "2027" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      expect(screen.getByRole("button", { name: "2026" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      await userEvent.click(
        screen.getByRole("button", { name: "Later years" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Earlier years" }),
      );
      expect(screen.getByRole("button", { name: "2027" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    it("returns to the selected day when going back to its month", async () => {
      renderCalendar();
      await userEvent.click(title(/^December 2026, choose month and year/));

      await userEvent.click(
        screen.getByRole("button", { name: "December 2026" }),
      );

      expect(
        screen.getByRole("button", { name: "Sunday, December 13, 2026" }),
      ).toHaveFocus();
    });
  });
});
