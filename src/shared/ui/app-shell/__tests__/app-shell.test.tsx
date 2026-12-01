import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  NAVIGATION_ITEMS,
  PRIMARY_NAVIGATION,
} from "@/shared/config/navigation";
import { AppShell } from "../app-shell";

vi.mock("next/navigation", () => ({ usePathname: () => "/goals/new-car" }));

function renderShell() {
  return render(
    <AppShell>
      <p>Page content</p>
    </AppShell>,
  );
}

describe("AppShell", () => {
  it("renders the page content inside the main landmark", () => {
    renderShell();

    expect(
      within(screen.getByRole("main")).getByText("Page content"),
    ).toBeInTheDocument();
  });

  it("offers a skip link to the main content", () => {
    renderShell();

    expect(
      screen.getByRole("link", { name: "Skip to content" }),
    ).toHaveAttribute("href", "#main-content");
  });

  it("links to every navigation item", () => {
    renderShell();

    for (const item of NAVIGATION_ITEMS) {
      const links = screen.getAllByRole("link", { name: item.label });
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect(link).toHaveAttribute("href", item.href);
      }
    }
  });

  it("shows the primary items in both the sidebar and the mobile tab bar", () => {
    renderShell();

    const mainNavigations = screen.getAllByRole("navigation", { name: "Main" });
    expect(mainNavigations).toHaveLength(2);
    for (const navigation of mainNavigations) {
      expect(within(navigation).getAllByRole("link")).toHaveLength(
        PRIMARY_NAVIGATION.length,
      );
    }
  });

  it("places account UI supplied by the layout in the sidebar and the phone header", () => {
    render(
      <AppShell
        sidebarFooter={<p>Sidebar account</p>}
        headerActions={<p>Header account</p>}
      >
        <p>Page content</p>
      </AppShell>,
    );

    expect(screen.getByText("Sidebar account").closest("aside")).not.toBeNull();
    expect(screen.getByText("Header account").closest("header")).not.toBeNull();
  });

  it("marks only the active section as the current page", () => {
    renderShell();

    const currentLinks = screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");

    expect(currentLinks.length).toBeGreaterThan(0);
    for (const link of currentLinks) {
      expect(link).toHaveAccessibleName("Goals");
    }
  });
});
