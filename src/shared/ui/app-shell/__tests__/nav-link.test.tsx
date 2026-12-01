import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavLink } from "../nav-link";

const { usePathname } = vi.hoisted(() => ({
  usePathname: vi.fn<() => string>(),
}));
vi.mock("next/navigation", () => ({ usePathname }));

describe("NavLink", () => {
  beforeEach(() => {
    usePathname.mockReset();
  });

  it("marks the link as the current page when its route is active", () => {
    usePathname.mockReturnValue("/goals/new-car");

    render(<NavLink href="/goals">Goals</NavLink>);

    expect(screen.getByRole("link", { name: "Goals" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("does not mark the link when another route is active", () => {
    usePathname.mockReturnValue("/expenses");

    render(<NavLink href="/goals">Goals</NavLink>);

    expect(screen.getByRole("link", { name: "Goals" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("passes link props through", () => {
    usePathname.mockReturnValue("/");

    render(
      <NavLink href="/settings" aria-label="Settings" className="icon-button">
        <svg />
      </NavLink>,
    );

    const link = screen.getByRole("link", { name: "Settings" });
    expect(link).toHaveAttribute("href", "/settings");
    expect(link).toHaveClass("icon-button");
  });
});
