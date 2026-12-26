import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import type { ShopSnapshot } from "../src/lib/model/offer-schema.ts";

type Store = typeof import("./snapshot-store.ts");

function snapshot(checkedAt: string): ShopSnapshot {
  return { shop: "protein-malta", checkedAt, offers: [], bundles: [] };
}

describe("writeSnapshot", () => {
  let dir: string;
  let store: Store;

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "supplements-data-"));
    process.env.DATA_DIR = dir;
    store = await import("./snapshot-store.ts");
  });

  afterAll(async () => {
    delete process.env.DATA_DIR;
    await rm(dir, { recursive: true, force: true });
  });

  it("keeps the earlier crawl when a later one replaces it, and not on a rerun of the same day", async () => {
    await store.writeSnapshot(snapshot("2026-12-23"));
    expect(await store.readPreviousSnapshot("protein-malta")).toBeNull();

    await store.writeSnapshot(snapshot("2027-01-05"));
    await store.writeSnapshot(snapshot("2027-01-05"));
    expect((await store.readPreviousSnapshot("protein-malta"))?.checkedAt).toBe("2026-12-23");
    expect((await store.readSnapshot("protein-malta"))?.checkedAt).toBe("2027-01-05");
  });
});
