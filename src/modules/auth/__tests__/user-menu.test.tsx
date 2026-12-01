import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "../application/current-user";
import { UserMenuView } from "../ui/user-menu";

vi.mock("../application/actions", () => ({ signOutOfTallyra: vi.fn() }));
vi.mock("../application/current-user", () => ({ getCurrentUser: vi.fn() }));

const NAMED_USER: CurrentUser = {
  id: "user_1",
  name: "Sam Rivera",
  email: "sam@example.com",
  image: null,
};

const PLACEMENTS = ["sidebar", "header"] as const;

describe("UserMenuView", () => {
  it("shows the name, email and initial on the sidebar profile button", () => {
    render(<UserMenuView user={NAMED_USER} placement="sidebar" />);

    const trigger = screen.getByRole("button", {
      name: "Account menu for Sam Rivera",
    });
    expect(trigger).toHaveTextContent("Sam Rivera");
    expect(trigger).toHaveTextContent("sam@example.com");
    expect(trigger).toHaveTextContent("S");
  });

  it("falls back to the email when the person has no name", () => {
    render(
      <UserMenuView user={{ ...NAMED_USER, name: null }} placement="sidebar" />,
    );

    expect(
      screen.getByRole("button", {
        name: "Account menu for sam@example.com",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("sam@example.com")).toHaveLength(1);
  });

  it.each(PLACEMENTS)(
    "keeps sign-out hidden until the %s menu is opened",
    (placement) => {
      render(<UserMenuView user={NAMED_USER} placement={placement} />);

      expect(
        screen.queryByRole("menuitem", { name: "Sign out" }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(PLACEMENTS)(
    "offers a sign-out item that submits the form in the %s menu",
    async (placement) => {
      render(<UserMenuView user={NAMED_USER} placement={placement} />);

      await userEvent.click(
        screen.getByRole("button", { name: "Account menu for Sam Rivera" }),
      );

      const signOut = screen.getByRole("menuitem", { name: "Sign out" });
      expect(signOut).toHaveAttribute("type", "submit");
      expect(signOut).toHaveFocus();
    },
  );

  it("shows who is signed in inside the phone menu", async () => {
    render(<UserMenuView user={NAMED_USER} placement="header" />);

    await userEvent.click(
      screen.getByRole("button", { name: "Account menu for Sam Rivera" }),
    );

    expect(screen.getByRole("menu")).toHaveTextContent("sam@example.com");
  });
});
