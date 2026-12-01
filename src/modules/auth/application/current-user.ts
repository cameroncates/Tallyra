import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { SIGN_IN_PATH } from "../domain/routes";

/** The narrow view of the signed-in person that the rest of the app may use. */
export interface CurrentUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  /** ISO 4217 code every amount of this user is recorded in. */
  currency: string;
}

/**
 * Reads and verifies the session. `use cache: private` keeps the result per browser
 * (never in a shared server cache) and lets repeated calls in one request reuse it.
 * Must be called inside a `<Suspense>` boundary because it reads the request.
 */
async function findCurrentUser(): Promise<CurrentUser | null> {
  "use cache: private";

  const session = await auth();
  const user = session?.user;
  if (!user?.id || !user.email) {
    return null;
  }

  return {
    id: user.id,
    name: user.name ?? null,
    email: user.email,
    image: user.image ?? null,
    currency: user.currency,
  };
}

/** The signed-in user, or a redirect to sign-in. Every user-scoped read and write starts here. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await findCurrentUser();
  if (!user) {
    redirect(SIGN_IN_PATH);
  }

  return user;
}
