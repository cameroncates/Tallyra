import { describe, expect, it } from "vitest";
import {
  isPublicPath,
  resolveSignedInDestination,
  resolveSignInRedirect,
  toSafeCallbackUrl,
} from "../domain/routes";

describe("isPublicPath", () => {
  it.each(["/sign-in", "/sign-in/check-email"])(
    "treats %s as public",
    (path) => {
      expect(isPublicPath(path)).toBe(true);
    },
  );

  it.each(["/", "/expenses", "/sign-in-later", "/settings"])(
    "treats %s as private",
    (path) => {
      expect(isPublicPath(path)).toBe(false);
    },
  );
});

describe("toSafeCallbackUrl", () => {
  it.each(["/expenses", "/goals/abc?tab=history", "/reports#top"])(
    "keeps the same-site path %s",
    (value) => {
      expect(toSafeCallbackUrl(value)).toBe(value);
    },
  );

  it.each([
    ["an absolute URL", "https://evil.example/steal"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a relative path", "expenses"],
    ["an empty value", ""],
    ["a missing value", undefined],
    ["a non-string value", 42],
    ["the sign-in page itself", "/sign-in?callbackUrl=/"],
    ["the check-email page", "/sign-in/check-email"],
  ])("falls back to the dashboard for %s", (_case, value) => {
    expect(toSafeCallbackUrl(value)).toBe("/");
  });
});

describe("resolveSignInRedirect", () => {
  it("lets requests with a session cookie through", () => {
    expect(
      resolveSignInRedirect({
        pathname: "/expenses",
        search: "",
        hasSessionCookie: true,
      }),
    ).toBeNull();
  });

  it("lets signed-out visitors reach public pages", () => {
    expect(
      resolveSignInRedirect({
        pathname: "/sign-in",
        search: "?error=Verification",
        hasSessionCookie: false,
      }),
    ).toBeNull();
  });

  it("sends signed-out visitors of the dashboard to a clean sign-in URL", () => {
    expect(
      resolveSignInRedirect({
        pathname: "/",
        search: "",
        hasSessionCookie: false,
      }),
    ).toBe("/sign-in");
  });

  it("remembers the private page, including its query, as the callback", () => {
    expect(
      resolveSignInRedirect({
        pathname: "/goals/abc",
        search: "?tab=history",
        hasSessionCookie: false,
      }),
    ).toBe("/sign-in?callbackUrl=%2Fgoals%2Fabc%3Ftab%3Dhistory");
  });
});

describe("resolveSignedInDestination", () => {
  it("returns to the page the person originally asked for", () => {
    expect(
      resolveSignedInDestination("?callbackUrl=%2Fgoals%3Ftab%3Dhistory"),
    ).toBe("/goals?tab=history");
  });

  it("goes to the dashboard without a callback", () => {
    expect(resolveSignedInDestination("")).toBe("/");
  });

  it("ignores a callback that points to another site", () => {
    expect(
      resolveSignedInDestination("?callbackUrl=https%3A%2F%2Fevil.example"),
    ).toBe("/");
  });
});
