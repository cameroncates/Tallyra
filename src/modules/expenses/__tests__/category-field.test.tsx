import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import {
  PRIMARY_EXPENSE_CATEGORY_IDS,
  type ExpenseCategoryId,
} from "../domain/categories";
import { CategoryField } from "../ui/category-field";

function Field({ initial }: { initial?: ExpenseCategoryId }) {
  const [value, setValue] = useState<ExpenseCategoryId | undefined>(initial);
  return (
    <>
      <CategoryField
        name="category"
        value={value}
        onChange={setValue}
        errorId="category-error"
      />
      <output aria-label="Chosen">{value ?? "none"}</output>
    </>
  );
}

function getOther() {
  return screen.getByRole("button", { name: /^Other/ });
}

function getChosen() {
  return screen.getByRole("status", { name: "Chosen" });
}

describe("CategoryField", () => {
  it("shows the common categories as tiles, plus Other", () => {
    render(<Field />);

    expect(screen.getAllByRole("radio")).toHaveLength(
      PRIMARY_EXPENSE_CATEGORY_IDS.length,
    );
    expect(getOther()).toHaveAttribute("aria-expanded", "false");
  });

  it("picks a common category from its tile", async () => {
    render(<Field />);

    await userEvent.click(screen.getByRole("radio", { name: "Groceries" }));

    expect(getChosen()).toHaveTextContent("groceries");
  });

  it("opens a searchable list of every category from Other", async () => {
    render(<Field />);

    await userEvent.click(getOther());

    const panel = screen.getByRole("dialog", { name: "All categories" });
    expect(within(panel).getByRole("combobox")).toHaveFocus();
    expect(
      within(panel).getByRole("option", { name: "Family support" }),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole("option", { name: "Other" }),
    ).toBeInTheDocument();
  });

  it("filters as you type and picks with Enter", async () => {
    render(<Field />);
    await userEvent.click(getOther());

    await userEvent.keyboard("gym");
    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Gym & fitness",
    ]);
    await userEvent.keyboard("{Enter}");

    expect(getChosen()).toHaveTextContent("fitness");
    expect(screen.getByRole("radio", { name: "Gym & fitness" })).toBeChecked();
    expect(getOther()).toHaveFocus();
  });

  it("moves through the list with the arrow keys", async () => {
    render(<Field />);
    await userEvent.click(getOther());
    await userEvent.keyboard("pet");

    const combobox = screen.getByRole("combobox");
    const [first] = screen.getAllByRole("option");
    expect(combobox).toHaveAttribute("aria-activedescendant", first?.id);

    await userEvent.keyboard("{Backspace}{Backspace}{Backspace}{ArrowDown}");
    const second = screen.getAllByRole("option")[1];
    expect(combobox).toHaveAttribute("aria-activedescendant", second?.id);
    expect(second).toHaveAttribute("aria-selected", "true");
  });

  it("puts a category picked from the list on the last tile", async () => {
    render(<Field />);
    await userEvent.click(getOther());

    await userEvent.click(screen.getByRole("option", { name: "Travel" }));

    expect(getChosen()).toHaveTextContent("travel");
    expect(screen.getByRole("radio", { name: "Travel" })).toBeChecked();
    expect(
      screen.queryByRole("radio", { name: "Subscriptions" }),
    ).not.toBeInTheDocument();
    expect(getOther()).toHaveAttribute("data-selected", "false");
  });

  it("keeps the picked category on its tile when another tile is chosen", async () => {
    render(<Field />);
    await userEvent.click(getOther());
    await userEvent.click(screen.getByRole("option", { name: "Pets" }));

    await userEvent.click(screen.getByRole("radio", { name: "Groceries" }));

    expect(screen.getByRole("radio", { name: "Pets" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Groceries" })).toBeChecked();
  });

  it("selects the Other tile only for the Other category", async () => {
    render(<Field />);
    await userEvent.click(getOther());

    await userEvent.click(screen.getByRole("option", { name: "Other" }));

    expect(getChosen()).toHaveTextContent("other");
    expect(
      screen.getByRole("button", { name: /^Other, selected/ }),
    ).toHaveAttribute("data-selected", "true");
    expect(
      screen.getByRole("radio", { name: "Subscriptions" }),
    ).toBeInTheDocument();
  });

  it("says when nothing matches", async () => {
    render(<Field />);
    await userEvent.click(getOther());

    await userEvent.keyboard("zzz");

    expect(screen.getByText("No category matches “zzz”.")).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("closes on Escape without changing the category", async () => {
    render(<Field initial="groceries" />);
    await userEvent.click(getOther());

    await userEvent.keyboard("travel{Escape}");

    expect(getOther()).toHaveAttribute("aria-expanded", "false");
    expect(getOther()).toHaveFocus();
    expect(getChosen()).toHaveTextContent("groceries");
  });

  it("shows an expense's less common category on the last tile when editing", async () => {
    render(<Field initial="pets" />);

    expect(screen.getByRole("radio", { name: "Pets" })).toBeChecked();

    await userEvent.click(getOther());
    expect(
      screen.getByRole("option", { name: "Pets, current" }),
    ).toHaveAttribute("aria-selected", "true");
  });
});
