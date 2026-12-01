import { describe, expect, it } from "vitest";
import {
  NAVIGATION_ITEMS,
  PRIMARY_NAVIGATION,
  SECONDARY_NAVIGATION,
} from "../navigation";

describe("navigation config", () => {
  it("has a unique href and label for every item", () => {
    const hrefs = NAVIGATION_ITEMS.map((item) => item.href);
    const labels = NAVIGATION_ITEMS.map((item) => item.label);

    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("uses absolute hrefs", () => {
    for (const item of NAVIGATION_ITEMS) {
      expect(item.href.startsWith("/")).toBe(true);
    }
  });

  it("splits every item into exactly one placement group", () => {
    expect(PRIMARY_NAVIGATION.length + SECONDARY_NAVIGATION.length).toBe(
      NAVIGATION_ITEMS.length,
    );
  });

  it("puts the dashboard first", () => {
    expect(PRIMARY_NAVIGATION[0]?.href).toBe("/");
  });
});
