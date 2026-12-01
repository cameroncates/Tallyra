import type { CurrentUser } from "../application/current-user";

export function buildCurrentUser(
  overrides: Partial<CurrentUser> = {},
): CurrentUser {
  return {
    id: "user_1",
    name: "Sam Rivera",
    email: "sam@example.com",
    image: null,
    currency: "USD",
    ...overrides,
  };
}
