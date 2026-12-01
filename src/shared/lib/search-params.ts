export type SearchParamValue = string | string[] | undefined;

/** A repeated query parameter (`?a=1&a=2`) arrives as an array; use its first value. */
export function firstSearchParam(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
