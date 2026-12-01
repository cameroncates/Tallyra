"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { isActivePath } from "@/shared/lib/navigation";

type NavLinkProps = Omit<
  ComponentProps<typeof Link>,
  "href" | "aria-current"
> & {
  href: string;
};

/**
 * The only part of the app shell that depends on the current route.
 * It sets `aria-current="page"`; the active look is styled with `aria-[current=page]:` variants.
 * Keeping it a tiny leaf means navigation re-renders these links, never the shell around them.
 */
export function NavLink({ href, ...linkProps }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = isActivePath(pathname, href);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      {...linkProps}
    />
  );
}
