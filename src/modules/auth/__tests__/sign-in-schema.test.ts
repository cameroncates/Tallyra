import { describe, expect, it } from "vitest";
import { emailSignInSchema } from "../domain/sign-in-schema";

function firstError(input: unknown): string | undefined {
  const result = emailSignInSchema.safeParse(input);
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe("emailSignInSchema", () => {
  it("normalizes the email so the same person always gets the same account", () => {
    expect(emailSignInSchema.parse({ email: "  Sam@Example.COM " })).toEqual({
      email: "sam@example.com",
    });
  });

  it.each([
    ["an empty email", "", "Enter your email address."],
    ["only spaces", "   ", "Enter your email address."],
    ["a missing @", "sam.example.com", "Enter a valid email address."],
    ["a missing domain", "sam@", "Enter a valid email address."],
  ])("rejects %s", (_case, email, message) => {
    expect(firstError({ email })).toBe(message);
  });

  it("rejects a missing field", () => {
    expect(firstError({})).toBe("Enter your email address.");
  });
});
