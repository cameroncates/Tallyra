import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "menu-item";

const DISABLED_CLASS_NAME = "disabled:cursor-not-allowed disabled:opacity-60";

const BUTTON_BASE_CLASS_NAME =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-colors duration-150";

const VARIANT_CLASS_NAMES: Record<ButtonVariant, string> = {
  primary: `${BUTTON_BASE_CLASS_NAME} bg-accent text-on-accent hover:bg-accent-hover`,
  secondary: `${BUTTON_BASE_CLASS_NAME} border border-border bg-surface text-ink hover:bg-surface-muted`,
  ghost: `${BUTTON_BASE_CLASS_NAME} text-ink-soft hover:bg-surface-muted hover:text-ink`,
  // A full-width row inside a `Menu`.
  "menu-item":
    "flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[15px] font-medium text-ink-soft transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:bg-surface-muted",
};

/** Button styles as a class string, so links can look like buttons too. */
export function buttonClassName(
  variant: ButtonVariant = "primary",
  className?: string,
): string {
  return [VARIANT_CLASS_NAMES[variant], DISABLED_CLASS_NAME, className]
    .filter(Boolean)
    .join(" ");
}

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
}

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName(variant, className)}
      {...props}
    />
  );
}
