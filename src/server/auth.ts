import "server-only";
import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import { detectRequestCurrency } from "@/modules/auth/application/default-currency";
import { CHECK_EMAIL_PATH, SIGN_IN_PATH } from "@/modules/auth/domain/routes";
import { DEFAULT_CURRENCY } from "@/shared/config/locale";
import { db } from "./db";

const prismaAdapter = PrismaAdapter(db);

function readCurrency(user: object): string {
  return "currency" in user && typeof user.currency === "string"
    ? user.currency
    : DEFAULT_CURRENCY;
}

/**
 * Auth.js reads AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET and AUTH_RESEND_KEY
 * from the environment by name; only the sender address is passed explicitly.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: {
    ...prismaAdapter,
    // New accounts start in the currency of the region they signed up from,
    // written in the same insert that creates the user.
    async createUser({ name, email, emailVerified, image }) {
      return db.user.create({
        data: {
          name,
          email,
          emailVerified,
          image,
          currency: await detectRequestCurrency(),
        },
      });
    },
  },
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
      return {
        ...session,
        user: { ...session.user, id: user.id, currency: readCurrency(user) },
      };
    },
  },
});
