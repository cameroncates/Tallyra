import type { Ref } from "react";

/** Passes an element to a ref of either kind, for components that also keep their own ref. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref) {
    ref.current = value;
  }
}
