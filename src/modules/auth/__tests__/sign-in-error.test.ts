import { describe, expect, it } from "vitest";
import { describeSignInError } from "../domain/sign-in-error";

describe("describeSignInError", () => {
  it("returns nothing when there is no error", () => {
    expect(describeSignInError(undefined)).toBeNull();
    expect(describeSignInError("")).toBeNull();
  });

  it("explains an expired or used magic link", () => {
    expect(describeSignInError("Verification")).toMatch(/expired/);
  });

  it("explains an email already linked to another method", () => {
    expect(describeSignInError("OAuthAccountNotLinked")).toMatch(
      /another sign-in method/,
    );
  });

  it("falls back to a generic message for unknown codes", () => {
    expect(describeSignInError("Configuration")).toBe(
      "We couldn't sign you in. Please try again.",
    );
  });
});
