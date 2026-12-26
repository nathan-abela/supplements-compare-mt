import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { ShopHistorySchema, ShopSnapshotSchema } from "../src/lib/model/offer-schema.ts";
import type { ShopHistory, ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import type { ShopId } from "../src/lib/model/shops.ts";
import { DATA_DIR } from "./data-dir.ts";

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

function snapshotFile(shop: ShopId): string {
  return path.join(DATA_DIR, "snapshots", `${shop}.json`);
}

function previousFile(shop: ShopId): string {
  return path.join(DATA_DIR, "review", "previous", `${shop}.json`);
}

async function readSnapshotFile(file: string): Promise<ShopSnapshot | null> {
  const text = await readFile(file, "utf8").catch(() => null);
  return text === null ? null : ShopSnapshotSchema.parse(JSON.parse(text));
}

/**
 * Validates and writes `data/snapshots/<shop>.json`, replacing the previous
 * crawl. The snapshot of an earlier day is kept in `data/review/previous`
 * first, so the two crawls can be compared. Writing the same day again leaves
 * that copy alone.
 */
export async function writeSnapshot(snapshot: ShopSnapshot): Promise<void> {
  const valid = ShopSnapshotSchema.parse(snapshot);
  const earlier = await readSnapshot(valid.shop);
  if (earlier && earlier.checkedAt < valid.checkedAt) {
    await write(previousFile(valid.shop), serialiseSnapshot(earlier));
  }
  await write(snapshotFile(valid.shop), serialiseSnapshot(valid));
}

/** The shop's latest snapshot, or null before its first crawl. */
export function readSnapshot(shop: ShopId): Promise<ShopSnapshot | null> {
  return readSnapshotFile(snapshotFile(shop));
}

/**
 * The snapshot the latest one replaced, or null when the shop was crawled once
 * or the git-ignored copy is gone.
 */
export function readPreviousSnapshot(shop: ShopId): Promise<ShopSnapshot | null> {
  return readSnapshotFile(previousFile(shop));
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
