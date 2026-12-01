import type { ReactNode } from "react";

/** Re-mounts on every navigation so each page plays a short, CSS-only enter animation. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="animate-page-enter motion-reduce:animate-none">
      {children}
    </div>
  );
}
