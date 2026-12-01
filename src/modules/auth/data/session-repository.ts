import "server-only";
import { db } from "@/server/db";

/** Whether a session token belongs to a session that hasn't expired yet. */
export async function isActiveSessionToken(
  sessionToken: string,
  now: Date = new Date(),
): Promise<boolean> {
  const session = await db.session.findUnique({
    where: { sessionToken },
    select: { expires: true },
  });

  return session !== null && session.expires > now;
}
