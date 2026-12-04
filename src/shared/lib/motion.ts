/** Motion helpers for animations that need JavaScript; CSS animations use the theme tokens. */

export function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

const FALLBACK_EASING = "ease-out";

/**
 * The theme's emphasized easing (`--ease-emphasized` in `globals.css`), read from the page
 * so the Web Animations API stays in step with the CSS transitions.
 */
export function emphasizedEasing(): string {
  const easing = getComputedStyle(document.documentElement)
    .getPropertyValue("--ease-emphasized")
    .trim();
  return easing || FALLBACK_EASING;
}
