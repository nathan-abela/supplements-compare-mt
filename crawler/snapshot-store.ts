import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { ShopHistorySchema, ShopSnapshotSchema } from "../src/lib/offer-schema.ts";
import type { ShopHistory, ShopSnapshot } from "../src/lib/offer-schema.ts";
import type { ShopId } from "../src/lib/shops.ts";

const DATA_DIR = path.resolve(import.meta.dirname, "../data");

function lines(records: unknown[]): string {
  return records.map((record) => JSON.stringify(record)).join(",\n");
}

/** One record per line, so a later crawl shows up in git as changed lines only. */
function serialiseSnapshot(snapshot: ShopSnapshot): string {
  const head = JSON.stringify({ shop: snapshot.shop, checkedAt: snapshot.checkedAt }).slice(0, -1);
  return `${head},"offers":[\n${lines(snapshot.offers)}\n],"bundles":[\n${lines(snapshot.bundles)}\n]}\n`;
}

/** One offer per line, sorted by id. */
function serialiseHistory(history: ShopHistory): string {
  const entries = Object.keys(history.offers)
    .sort()
    .map((id) => `${JSON.stringify(id)}:${JSON.stringify(history.offers[id])}`);
  return `{"shop":${JSON.stringify(history.shop)},"offers":{\n${entries.join(",\n")}\n}}\n`;
}

async function write(file: string, content: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
}

/** Validates and writes `data/snapshots/<shop>.json`, replacing the previous crawl. */
export async function writeSnapshot(snapshot: ShopSnapshot): Promise<void> {
  const valid = ShopSnapshotSchema.parse(snapshot);
  await write(path.join(DATA_DIR, "snapshots", `${valid.shop}.json`), serialiseSnapshot(valid));
}

/** The shop's latest snapshot, or null before its first crawl. */
export async function readSnapshot(shop: ShopId): Promise<ShopSnapshot | null> {
  const file = path.join(DATA_DIR, "snapshots", `${shop}.json`);
  const text = await readFile(file, "utf8").catch(() => null);
  return text === null ? null : ShopSnapshotSchema.parse(JSON.parse(text));
}

/**
 * Writes a report made for reading, not for the site, to `data/review/<name>`.
 * The folder is git-ignored.
 */
export async function writeReview(name: string, content: string): Promise<string> {
  const file = path.join(DATA_DIR, "review", name);
  await write(file, content);
  return file;
}

/** The shop's price history so far, or null before its first crawl. */
export async function readHistory(shop: ShopId): Promise<ShopHistory | null> {
  const file = path.join(DATA_DIR, "history", `${shop}.json`);
  const text = await readFile(file, "utf8").catch(() => null);
  return text === null ? null : ShopHistorySchema.parse(JSON.parse(text));
}

/** Validates and writes `data/history/<shop>.json`. */
export async function writeHistory(history: ShopHistory): Promise<void> {
  const valid = ShopHistorySchema.parse(history);
  await write(path.join(DATA_DIR, "history", `${valid.shop}.json`), serialiseHistory(valid));
}
