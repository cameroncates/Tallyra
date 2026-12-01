/**
 * Scrolls `container` just enough to show `item`. Unlike `scrollIntoView`, it never
 * scrolls anything else (the page, a sheet or a popover around the container).
 */
export function keepInView(container: HTMLElement, item: HTMLElement): void {
  const itemTop = item.offsetTop - container.offsetTop;
  const itemBottom = itemTop + item.offsetHeight;

  if (itemTop < container.scrollTop) {
    container.scrollTop = itemTop;
  } else if (itemBottom > container.scrollTop + container.clientHeight) {
    container.scrollTop = itemBottom - container.clientHeight;
  }
}
