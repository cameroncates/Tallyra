import type { ReactNode } from "react";
import { BottomNavigation, MobileHeader } from "./mobile-navigation";
import { Sidebar } from "./sidebar";

/**
 * The persistent frame around every signed-in page.
 * It is a Server Component rendered from a layout, so it stays mounted across navigations;
 * only `children` (the page) changes.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main-content"
        className="bg-accent text-on-accent sr-only z-50 rounded-lg px-4 py-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main
          id="main-content"
          className="flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-8 md:pb-12"
        >
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      <BottomNavigation />
    </div>
  );
}
