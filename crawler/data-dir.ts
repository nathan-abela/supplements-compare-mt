import path from "node:path";

/**
 * Where raw feeds, snapshots, history and reports live. Setting `DATA_DIR`
 * points a run at a copy, ex. to rehearse a crawl without touching the
 * committed data.
 */
export const DATA_DIR = path.resolve(
  process.env.DATA_DIR ?? path.join(import.meta.dirname, "../data"),
);

/** True when a run works on a copy of the data and not on the repo's own. */
export const IS_DATA_COPY = process.env.DATA_DIR !== undefined;
