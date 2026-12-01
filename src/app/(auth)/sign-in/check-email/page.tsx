import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SIGN_IN_PATH } from "@/modules/auth/domain/routes";
import { buttonClassName } from "@/shared/ui/button";

export const metadata: Metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <span className="bg-accent-soft text-accent flex size-14 items-center justify-center rounded-2xl">
        <MailCheck className="size-7" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-semibold">
          Check your email
        </h1>
        <p className="text-muted text-[15px]">
          We sent you a sign-in link. Open it on this device to continue. The
          link expires in 24 hours.
        </p>
      </div>
      <Link
        href={SIGN_IN_PATH}
        className={buttonClassName("secondary", "w-full")}
      >
        Use a different email
      </Link>
    </div>
  );
}
