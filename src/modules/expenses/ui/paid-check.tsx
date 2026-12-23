import { Check } from "lucide-react";

interface PaidCheckProps {
  expenseName: string;
  paid: boolean;
  onToggle: () => void;
  /** A smaller circle for rows inside a group; the touch target stays 44px. */
  small?: boolean;
}

/** The checklist's circle: ticked when the expense is paid. */
export function PaidCheck({
  expenseName,
  paid,
  onToggle,
  small = false,
}: PaidCheckProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={paid}
      aria-label={`${expenseName} paid`}
      onClick={onToggle}
      className="-ml-1.5 flex size-11 shrink-0 items-center justify-center rounded-xl"
    >
      <span
        aria-hidden="true"
        data-paid={paid}
        className={`border-muted/60 text-on-accent data-[paid=true]:bg-accent ease-emphasized flex ${small ? "size-[18px]" : "size-[22px]"} items-center justify-center rounded-full border-2 transition-colors duration-200 data-[paid=true]:border-transparent motion-reduce:transition-none`}
      >
        {paid ? (
          <Check className={small ? "size-3" : "size-3.5"} strokeWidth={3} />
        ) : null}
      </span>
    </button>
  );
}
