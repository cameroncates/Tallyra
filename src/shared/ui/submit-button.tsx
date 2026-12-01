"use client";

import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

interface SubmitButtonProps extends Omit<
  ComponentProps<typeof Button>,
  "type"
> {
  /** Shown while the surrounding form is submitting. Defaults to `children`. */
  pendingChildren?: ReactNode;
}

/** A form's submit button that disables itself while the form's action runs. */
export function SubmitButton({
  children,
  pendingChildren,
  disabled,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      {...props}
    >
      {pending ? (pendingChildren ?? children) : children}
    </Button>
  );
}
