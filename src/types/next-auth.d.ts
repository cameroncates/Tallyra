import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  /** Fields added to the session by the `session` callback in `src/server/auth.ts`. */
  interface Session {
    user: { id: string; currency: string } & DefaultSession["user"];
  }
}
