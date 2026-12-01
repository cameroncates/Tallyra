import Link from "next/link";
import type { ReactNode } from "react";
import {
  PRIMARY_NAVIGATION,
  SECONDARY_NAVIGATION,
  type NavigationItem,
} from "@/shared/config/navigation";
import { Logo } from "@/shared/ui/logo";
import { NavLink } from "./nav-link";

const LINK_CLASS_NAME =
  "flex min-h-11 items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-ink-soft transition-colors duration-150 hover:bg-surface-muted hover:text-ink aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-accent";

function SidebarLinks({ items }: { items: readonly NavigationItem[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <NavLink href={href} className={LINK_CLASS_NAME}>
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/** Desktop navigation (md and up). `footer` holds account UI supplied by the layout. */
export function Sidebar({ footer }: { footer?: ReactNode }) {
  return (
    <aside className="border-border bg-surface sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-7 border-r px-5 py-7 md:flex">
      <Link
        href="/"
        aria-label="Tallyra home"
        className="self-start rounded-[10px] px-2"
      >
        <Logo />
      </Link>

      <nav aria-label="Main">
        <SidebarLinks items={PRIMARY_NAVIGATION} />
      </nav>

      <nav aria-label="Account" className="mt-auto">
        <SidebarLinks items={SECONDARY_NAVIGATION} />
      </nav>

      {footer}
    </aside>
  );
}
