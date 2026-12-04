/** A count with its noun: 1 → "1 expense", 3 → "3 expenses". English copy only. */
export function formatCount(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
