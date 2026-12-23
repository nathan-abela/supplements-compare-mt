import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { VirtualItem } from "@tanstack/react-virtual";
import { useLayoutEffect, useRef, useState } from "react";

interface VirtualRows<T> {
  /** Goes on the element that holds the rows. */
  ref: React.RefObject<T | null>;
  /** Goes on a row, with its index as `data-index`, when rows can differ from `size`. */
  measure: (row: Element | null) => void;
  /** The rows to render now. */
  items: VirtualItem[];
  /** Height of the rows left out above and below, to pad the holder with. */
  before: number;
  after: number;
}

/**
 * Renders only the rows near the viewport of a list that scrolls with the page.
 *
 * @param size The height of a row, in pixels. A row that is measured may differ.
 * @param gap Space between rows, in pixels.
 */
export function useVirtualRows<T extends HTMLElement>(
  count: number,
  size: number,
  gap = 0,
): VirtualRows<T> {
  const ref = useRef<T>(null);
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    if (ref.current) setTop(Math.round(ref.current.getBoundingClientRect().top + window.scrollY));
  });

  const virtualizer = useWindowVirtualizer({
    count,
    estimateSize: () => size,
    gap,
    overscan: 8,
    scrollMargin: top,
  });
  const items = virtualizer.getVirtualItems();
  const first = items.at(0);
  const last = items.at(-1);
  return {
    ref,
    measure: virtualizer.measureElement,
    items,
    before: first ? first.start - top : 0,
    after: last ? virtualizer.getTotalSize() - (last.end - top) : 0,
  };
}
