import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { CHECK_EMAIL_PATH, SIGN_IN_PATH } from "@/modules/auth/domain/routes";
import { db } from "./db";

/**
 * Auth.js reads AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET and AUTH_RESEND_KEY
 * from the environment by name; only the sender address is passed explicitly.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  session: { strategy: "database" },
  providers: [
    Google({
      // Google verifies email ownership, so someone who first signed in with a
      // magic link can later use Google for the same address without a dead end.
      allowDangerousEmailAccountLinking: true,
    }),
    Resend({ from: process.env.AUTH_EMAIL_FROM }),
  ],
  pages: {
    signIn: SIGN_IN_PATH,
    verifyRequest: CHECK_EMAIL_PATH,
    error: SIGN_IN_PATH,
  },
  callbacks: {
    session({ session, user }) {
      return { ...session, user: { ...session.user, id: user.id } };
    },
  },
});
