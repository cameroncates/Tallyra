import { useId, type ComponentProps, type ReactNode } from "react";
import { LABEL_CLASS_NAME } from "./form-field";

interface SwitchProps extends Omit<
  ComponentProps<"input">,
  "type" | "role" | "className"
> {
  label: string;
  hint?: ReactNode;
}

/**
 * An on/off setting: a native checkbox with the switch role, so it works with forms,
 * keyboards and screen readers, drawn as a sliding toggle. The whole row is clickable.
 */
export function Switch({ label, hint, id, ...props }: SwitchProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const labelId = `${inputId}-label`;
  const hintId = `${inputId}-hint`;

  return (
    <label
      htmlFor={inputId}
      className="border-border flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3"
    >
      <span className="flex flex-col">
        <span id={labelId} className={LABEL_CLASS_NAME}>
          {label}
        </span>
        {hint ? (
          <span id={hintId} className="text-muted text-[13px]">
            {hint}
          </span>
        ) : null}
      </span>
      <input
        id={inputId}
        type="checkbox"
        role="switch"
        // Named by the title only; the hint is its description, not part of its name.
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        className="peer sr-only"
        {...props}
      />
      <span
        aria-hidden="true"
        className="bg-surface-muted peer-checked:bg-accent peer-focus-visible:outline-accent after:bg-surface relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:shadow after:transition-transform peer-checked:after:translate-x-5 motion-reduce:after:transition-none"
      />
    </label>
  );
}
