const MINUTE_MS = 60_000;

/**
 * Counts the pages of a crawl that loads one page per product. The time left
 * goes by the pace of this run, so pages saved by an earlier one do not count.
 *
 * @param total Every page the crawl needs.
 * @param saved How many of those an earlier run already saved.
 * @returns A function that gives the label of the next page, ex. "104/322, 38 min left".
 */
export function countPages(total: number, saved: number, now = Date.now): () => string {
  const startedAt = now();
  let loaded = 0;
  return () => {
    const position = `${saved + loaded + 1}/${total}`;
    const left = total - saved - loaded;
    const leftMs = loaded === 0 ? null : ((now() - startedAt) / loaded) * left;
    loaded += 1;
    if (leftMs === null) return position;
    return `${position}, ${Math.max(1, Math.round(leftMs / MINUTE_MS))} min left`;
  };
}
