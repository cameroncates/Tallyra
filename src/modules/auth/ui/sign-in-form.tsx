"use client";

import { Mail } from "lucide-react";
import { useActionState, useId } from "react";
import { SubmitButton } from "@/shared/ui/submit-button";
import {
  signInWithEmail,
  signInWithGoogle,
  type EmailSignInState,
} from "../application/actions";
import { CALLBACK_URL_PARAM } from "../domain/routes";
import { GoogleLogo } from "./google-logo";

const INITIAL_STATE: EmailSignInState = { email: "", error: null };

interface SignInFormProps {
  callbackUrl: string;
  /** A message carried over from a failed sign-in attempt (e.g. an expired link). */
  notice: string | null;
}

export function SignInForm({ callbackUrl, notice }: SignInFormProps) {
  const [state, emailFormAction] = useActionState(
    signInWithEmail,
    INITIAL_STATE,
  );
  const emailId = useId();
  const errorId = useId();
  const hasError = state.error !== null;

  return (
    <div className="flex flex-col gap-5">
      {notice ? (
        <p
          role="alert"
          className="bg-attention-soft text-attention rounded-xl px-4 py-3 text-sm font-medium"
        >
          {notice}
        </p>
      ) : null}

      <form action={signInWithGoogle}>
        <input type="hidden" name={CALLBACK_URL_PARAM} value={callbackUrl} />
        <SubmitButton
          variant="secondary"
          className="w-full"
          pendingChildren="Opening Google…"
        >
          <GoogleLogo />
          Continue with Google
        </SubmitButton>
      </form>

      <div className="text-muted flex items-center gap-3 text-xs font-medium tracking-wide uppercase">
        <span className="bg-border h-px flex-1" />
        or
        <span className="bg-border h-px flex-1" />
      </div>

      <form action={emailFormAction} noValidate className="flex flex-col gap-3">
        <input type="hidden" name={CALLBACK_URL_PARAM} value={callbackUrl} />
        <label htmlFor={emailId} className="text-ink text-sm font-medium">
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          defaultValue={state.email}
          aria-invalid={hasError}
          aria-describedby={hasError ? errorId : undefined}
          className="border-border bg-surface text-ink placeholder:text-muted focus-visible:border-accent aria-invalid:border-attention min-h-11 rounded-xl border px-4 text-[15px] transition-colors"
        />
        {hasError ? (
          <p id={errorId} role="alert" className="text-attention text-sm">
            {state.error}
          </p>
        ) : null}
        <SubmitButton className="mt-1 w-full" pendingChildren="Sending link…">
          <Mail className="size-4" aria-hidden="true" />
          Email me a sign-in link
        </SubmitButton>
      </form>
    </div>
  );
}

export function SignInFormSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-hidden="true">
      <div className="bg-surface-muted h-11 rounded-xl" />
      <div className="bg-surface-muted mx-auto h-3 w-10 rounded" />
      <div className="bg-surface-muted h-4 w-12 rounded" />
      <div className="bg-surface-muted h-11 rounded-xl" />
      <div className="bg-surface-muted h-11 rounded-xl" />
    </div>
  );
}
