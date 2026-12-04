import { Check } from "lucide-react";

interface PaidCheckProps {
  expenseName: string;
  paid: boolean;
  onToggle: () => void;
}

/** The checklist's circle: ticked when the expense is paid. */
export function PaidCheck({ expenseName, paid, onToggle }: PaidCheckProps) {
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
        className="border-muted/60 text-on-accent data-[paid=true]:bg-accent ease-emphasized flex size-[22px] items-center justify-center rounded-full border-2 transition-colors duration-200 data-[paid=true]:border-transparent motion-reduce:transition-none"
      >
        {paid ? <Check className="size-3.5" strokeWidth={3} /> : null}
      </span>
    </button>
  );
}
