/**
 * Auth.js sends people back to the sign-in page with `?error=<code>`.
 * These are the codes worth explaining; anything else gets a generic message.
 */
const SIGN_IN_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  Verification:
    "That sign-in link has expired or was already used. Enter your email to get a new one.",
  OAuthAccountNotLinked:
    "This email is already linked to another sign-in method. Use the method you signed up with.",
  AccessDenied: "Sign-in was cancelled or isn't allowed for this account.",
};

const GENERIC_SIGN_IN_ERROR = "We couldn't sign you in. Please try again.";

export function describeSignInError(code: unknown): string | null {
  if (typeof code !== "string" || code.length === 0) {
    return null;
  }

  return SIGN_IN_ERROR_MESSAGES[code] ?? GENERIC_SIGN_IN_ERROR;
}
