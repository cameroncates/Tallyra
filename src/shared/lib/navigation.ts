/**
 * Whether a navigation item should be shown as the current page.
 * The root only matches exactly; other items also match their nested routes
 * (e.g. `/goals/123` keeps "Goals" active) but not look-alike prefixes (`/goalsx`).
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
