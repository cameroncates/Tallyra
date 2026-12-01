import Link from "next/link";
import type { ReactNode } from "react";
import {
  PRIMARY_NAVIGATION,
  SECONDARY_NAVIGATION,
} from "@/shared/config/navigation";
import { Logo } from "@/shared/ui/logo";
import { NavLink } from "./nav-link";

/**
 * Top bar on phones: brand, the secondary items (e.g. Settings) as icon buttons,
 * and `actions` (account UI) supplied by the layout.
 */
export function MobileHeader({ actions }: { actions?: ReactNode }) {
  return (
    <header className="border-border bg-surface/90 sticky top-0 z-20 flex h-16 items-center justify-between border-b px-4 backdrop-blur-md md:hidden">
      <Link href="/" aria-label="Tallyra home" className="rounded-[10px]">
        <Logo />
      </Link>

      <nav aria-label="Account" className="flex items-center gap-1">
        {SECONDARY_NAVIGATION.map(({ href, label, icon: Icon }) => (
          <NavLink
            key={href}
            href={href}
            aria-label={label}
            className="text-ink-soft hover:bg-surface-muted aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent flex size-11 items-center justify-center rounded-xl transition-colors"
          >
            <Icon className="size-5" aria-hidden="true" />
          </NavLink>
        ))}
        {actions}
      </nav>
    </header>
  );
}

/** Bottom tab bar on phones with the primary destinations. */
export function BottomNavigation() {
  return (
    <nav
      aria-label="Main"
      className="border-border bg-surface/90 fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="flex">
        {PRIMARY_NAVIGATION.map(({ href, label, icon: Icon }) => (
          <li key={href} className="flex-1">
            <NavLink
              href={href}
              className="text-muted aria-[current=page]:text-accent flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors aria-[current=page]:font-semibold"
            >
              <Icon className="size-[22px]" aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
