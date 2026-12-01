"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/server/auth";
import { SIGN_IN_PATH, toSafeCallbackUrl } from "../domain/routes";
import { emailSignInSchema } from "../domain/sign-in-schema";

export interface EmailSignInState {
  email: string;
  error: string | null;
}

const SEND_LINK_FAILED =
  "We couldn't send the sign-in link. Please try again in a moment.";

export async function signInWithEmail(
  _previousState: EmailSignInState,
  formData: FormData,
): Promise<EmailSignInState> {
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail : "";
  const parsed = emailSignInSchema.safeParse({ email });

  if (!parsed.success) {
    return {
      email,
      error: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }

  try {
    // On success this throws Next's redirect to the "check your email" page.
    await signIn("resend", {
      email: parsed.data.email,
      redirectTo: toSafeCallbackUrl(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { email, error: SEND_LINK_FAILED };
    }
    throw error;
  }

  return { email, error: null };
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  await signIn("google", {
    redirectTo: toSafeCallbackUrl(formData.get("callbackUrl")),
  });
}

export async function signOutOfTallyra(): Promise<void> {
  await signOut({ redirectTo: SIGN_IN_PATH });
}
