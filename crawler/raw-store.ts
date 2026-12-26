import { appendFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ShopId } from "../src/lib/model/shops.ts";
import { DATA_DIR } from "./data-dir.ts";

const RAW_DIR = path.join(DATA_DIR, "raw");

/** What one crawl of one shop fetched, before any interpretation. */
export interface RawCrawl {
  /** The day of the crawl, as YYYY-MM-DD. */
  date: string;
  items: unknown[];
}

/**
 * Progress of a crawl that takes many requests, kept on disk so a crawl that
 * stops halfway picks up where it left off without asking the shop again.
 */
export interface Checkpoint {
  /** The record saved under this key earlier today, or undefined. */
  get(key: string): unknown;
  set(key: string, item: unknown): Promise<void>;
}

/** Today's date in local time, as YYYY-MM-DD. */
export function today(): string {
  return new Date().toLocaleDateString("en-CA");
}

function checkpointFile(shop: ShopId): string {
  return path.join(RAW_DIR, shop, `${today()}.partial.jsonl`);
}

/** Opens today's checkpoint for a shop. A checkpoint from an earlier day is not reused. */
export async function openCheckpoint(shop: ShopId): Promise<Checkpoint> {
  const file = checkpointFile(shop);
  await mkdir(path.dirname(file), { recursive: true });
  const text = await readFile(file, "utf8").catch(() => "");
  const saved = new Map<string, unknown>();
  for (const line of text.split("\n").filter(Boolean)) {
    const [key, item] = JSON.parse(line) as [string, unknown];
    saved.set(key, item);
  }
  return {
    get: (key) => saved.get(key),
    set: async (key, item) => {
      saved.set(key, item);
      await appendFile(file, `${JSON.stringify([key, item])}\n`);
    },
  };
}

/** Saves a finished crawl and drops its checkpoint. */
export async function saveRaw(shop: ShopId, items: unknown[]): Promise<string> {
  const file = path.join(RAW_DIR, shop, `${today()}.json`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(items));
  await rm(checkpointFile(shop), { force: true });
  return file;
}

/** The most recent finished crawl of a shop, or null when there is none. */
export async function loadLatestRaw(shop: ShopId): Promise<RawCrawl | null> {
  const dir = path.join(RAW_DIR, shop);
  const files = await readdir(dir).catch(() => []);
  const latest = files
    .filter((file) => file.endsWith(".json"))
    .sort()
    .at(-1);
  if (!latest) return null;
  const items = JSON.parse(await readFile(path.join(dir, latest), "utf8")) as unknown[];
  return { date: latest.replace(".json", ""), items };
}
