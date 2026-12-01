import { describe, expect, it } from "vitest";
import { isActivePath } from "../navigation";

describe("isActivePath", () => {
  it("matches the root only on the root path", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/goals", "/")).toBe(false);
  });

  it("matches an item on its own path", () => {
    expect(isActivePath("/goals", "/goals")).toBe(true);
  });

  it("keeps an item active on its nested routes", () => {
    expect(isActivePath("/goals/new-car", "/goals")).toBe(true);
    expect(isActivePath("/expenses/2026-12/edit", "/expenses")).toBe(true);
  });

  it("does not match paths that only share a prefix", () => {
    expect(isActivePath("/goalsx", "/goals")).toBe(false);
    expect(isActivePath("/report", "/reports")).toBe(false);
  });
});
