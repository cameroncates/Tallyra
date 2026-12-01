import { NextResponse, type NextRequest } from "next/server";
import { isActiveSessionToken } from "@/modules/auth/data/session-repository";
import {
  resolveSignedInDestination,
  resolveSignInRedirect,
  SESSION_COOKIE_NAMES,
  SIGN_IN_PATH,
} from "@/modules/auth/domain/routes";

function readSessionToken(request: NextRequest): string | undefined {
  for (const name of SESSION_COOKIE_NAMES) {
    const value = request.cookies.get(name)?.value;
    if (value) {
      return value;
    }
  }
  return undefined;
}

/**
 * Private pages: an optimistic cookie check only, with no database access, so every
 * navigation stays fast. The session is verified by `getCurrentUser()` wherever user
 * data is read or changed.
 *
 * The sign-in page is the one exception: when a session cookie is present, the session
 * is verified here so a signed-in person is redirected before any HTML is sent (no flash
 * of the form), while a stale cookie still gets the form instead of a redirect loop.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const sessionToken = readSessionToken(request);

  if (pathname === SIGN_IN_PATH) {
    if (sessionToken && (await isActiveSessionToken(sessionToken))) {
      return NextResponse.redirect(
        new URL(resolveSignedInDestination(search), request.url),
      );
    }
    return NextResponse.next();
  }

  const redirectPath = resolveSignInRedirect({
    pathname,
    search,
    hasSessionCookie: sessionToken !== undefined,
  });

  if (redirectPath === null) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL(redirectPath, request.url));
}

export const config = {
  // Skip API routes (Auth.js callbacks, health check), Next.js assets and files with an extension.
  matcher: ["/((?!api|_next/static|_next/image|.*\\.[\\w]+$).*)"],
};
