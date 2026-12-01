import type { ReactNode } from "react";

/** The shared look of text inputs, selects and textareas. */
export const INPUT_CLASS_NAME =
  "border-border bg-surface text-ink placeholder:text-muted focus-visible:border-accent aria-invalid:border-attention min-h-11 w-full rounded-xl border px-4 text-[15px] transition-colors";

export const LABEL_CLASS_NAME = "text-ink text-sm font-medium";

/** `aria-describedby` for a field: its hint and, when there is one, its error. */
export function describedBy(
  ...ids: ReadonlyArray<string | false | null | undefined>
): string | undefined {
  const present = ids.filter(Boolean);
  return present.length > 0 ? present.join(" ") : undefined;
}

interface FormFieldProps {
  label: string;
  htmlFor: string;
  /** Lets a control be labelled by the label plus its own text (see `DateField`). */
  labelId?: string;
  /** Id for the error message, referenced by the control's `aria-describedby`. */
  errorId: string;
  error?: string;
  hint?: ReactNode;
  hintId?: string;
  children: ReactNode;
}

/** A label, a control and its error message, laid out consistently. */
export function FormField({
  label,
  htmlFor,
  labelId,
  errorId,
  error,
  hint,
  hintId,
  children,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label id={labelId} htmlFor={htmlFor} className={LABEL_CLASS_NAME}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={hintId} className="text-muted text-[13px]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-attention text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
