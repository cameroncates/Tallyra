export const SIGN_IN_PATH = "/sign-in";
export const CHECK_EMAIL_PATH = "/sign-in/check-email";
export const DEFAULT_SIGNED_IN_PATH = "/";
export const CALLBACK_URL_PARAM = "callbackUrl";

/**
 * Cookies Auth.js uses for a database session. The `__Secure-` name is used over HTTPS.
 * Their presence is only an optimistic hint; the session itself is verified on the server.
 */
export const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
] as const;

const PUBLIC_PATHS: readonly string[] = [SIGN_IN_PATH];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * Only same-site relative paths are allowed as a post-sign-in destination,
 * so a crafted link can't send people to another site (open redirect).
 */
export function toSafeCallbackUrl(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return DEFAULT_SIGNED_IN_PATH;
  }

  // "//host" and "/\host" are treated as other origins by browsers.
  if (value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_SIGNED_IN_PATH;
  }

  const pathname = value.split(/[?#]/, 1)[0] ?? "";
  if (isPublicPath(pathname)) {
    return DEFAULT_SIGNED_IN_PATH;
  }

  return value;
}

interface SignInRedirectInput {
  pathname: string;
  search: string;
  hasSessionCookie: boolean;
}

/**
 * Where a request should be sent before it reaches a page, or `null` to let it through.
 * Signed-out visitors to a private page go to sign-in and come back afterwards.
 */
export function resolveSignInRedirect({
  pathname,
  search,
  hasSessionCookie,
}: SignInRedirectInput): string | null {
  if (hasSessionCookie || isPublicPath(pathname)) {
    return null;
  }

  const destination = `${pathname}${search}`;
  if (destination === DEFAULT_SIGNED_IN_PATH) {
    return SIGN_IN_PATH;
  }

  const params = new URLSearchParams({ [CALLBACK_URL_PARAM]: destination });
  return `${SIGN_IN_PATH}?${params.toString()}`;
}

/** Where an already signed-in visitor of the sign-in page should go instead. */
export function resolveSignedInDestination(search: string): string {
  const callbackUrl = new URLSearchParams(search).get(CALLBACK_URL_PARAM);
  return toSafeCallbackUrl(callbackUrl ?? undefined);
}
