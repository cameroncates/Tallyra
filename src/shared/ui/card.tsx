import Link from "next/link";
import { useId, type ReactNode } from "react";

interface CardProps {
  title: string;
  /** Optional link or button shown next to the title, e.g. "See all". */
  action?: ReactNode;
  children: ReactNode;
}

/** A titled section on the card surface. The title labels the section for assistive tech. */
export function Card({ title, action, children }: CardProps) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="border-border bg-surface rounded-[18px] border"
    >
      <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-3">
        <h2 id={headingId} className="font-display text-xl font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A quiet link for a card's `action` slot. */
export function CardLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-accent hover:text-accent-hover rounded-md text-sm font-semibold"
    >
      {children}
    </Link>
  );
}
