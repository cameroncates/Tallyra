import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInFormSkeleton } from "@/modules/auth/ui/sign-in-form";
import { SignInPanel } from "@/modules/auth/ui/sign-in-panel";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <>
      <header className="flex flex-col gap-1 text-center">
        <h1 className="font-display text-2xl font-semibold">
          Welcome to Tallyra
        </h1>
        <p className="text-muted text-[15px]">
          Sign in or create your account. No password needed.
        </p>
      </header>

      <Suspense fallback={<SignInFormSkeleton />}>
        <SignInPanel searchParams={searchParams} />
      </Suspense>
    </>
  );
}
