"use client";

import { AlignJustify, Rows2, type LucideIcon } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { chooseExpenseView } from "../application/expense-view-actions";
import type { ExpenseView } from "../domain/expense-view";

const OPTIONS: ReadonlyArray<{
  view: ExpenseView;
  label: string;
  icon: LucideIcon;
}> = [
  { view: "comfortable", label: "Comfortable", icon: Rows2 },
  { view: "compact", label: "Compact", icon: AlignJustify },
];

/**
 * Switches the list between roomy rows and a compact checklist. The choice shows at
 * once and is remembered on this device for next time.
 */
export function ExpenseViewToggle({ view }: { view: ExpenseView }) {
  const [shownView, showView] = useOptimistic(view);
  const [, startTransition] = useTransition();

  return (
    <div
      role="group"
      aria-label="View"
      className="bg-surface-muted flex shrink-0 gap-0.5 rounded-xl p-[3px]"
    >
      {OPTIONS.map(({ view: option, label, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={shownView === option}
          aria-label={label}
          onClick={() => {
            if (option === shownView) {
              return;
            }
            startTransition(async () => {
              showView(option);
              await chooseExpenseView(option);
            });
          }}
          className="text-muted hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink flex min-h-[38px] min-w-11 items-center justify-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium transition-colors aria-pressed:font-semibold aria-pressed:shadow-sm"
        >
          <Icon className="size-4" aria-hidden="true" />
          <span className="hidden md:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
