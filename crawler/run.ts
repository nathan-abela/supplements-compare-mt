import type { ShopSnapshot } from "../src/lib/offer-schema.ts";
import { SHOPS } from "../src/lib/shops.ts";
import type { Shop } from "../src/lib/shops.ts";
import { openPacedBrowser } from "./browser.ts";
import type { PacedBrowser } from "./browser.ts";
import { applyBundleContents, readBundleContents } from "./bundle-contents.ts";
import { recordSnapshot } from "./history.ts";
import { buildMatchingReview } from "./match/review.ts";
import type { NormaliseResult } from "./offer-parts.ts";
import { loadLatestRaw, openCheckpoint, saveRaw } from "./raw-store.ts";
import type { Checkpoint } from "./raw-store.ts";
import { fetchShopifyFeed } from "./shopify/feed.ts";
import { normaliseShopify } from "./shopify/normalise.ts";
import {
  readHistory,
  readSnapshot,
  writeHistory,
  writeReview,
  writeSnapshot,
} from "./snapshot-store.ts";
import { fetchWixFeed } from "./wix/feed.ts";
import { normaliseWix } from "./wix/normalise.ts";
import { fetchWooFeed } from "./woocommerce/feed.ts";
import { normaliseWoo } from "./woocommerce/normalise.ts";

/** What the crawler needs from a shop platform. */
interface Adapter {
  fetch(browser: PacedBrowser, domain: string, checkpoint: Checkpoint): Promise<unknown[]>;
  normalise(shop: Shop, items: unknown[], checkedAt: string): NormaliseResult;
}

const ADAPTERS: Record<Shop["platform"], Adapter> = {
  shopify: { fetch: fetchShopifyFeed, normalise: normaliseShopify },
  woocommerce: { fetch: fetchWooFeed, normalise: normaliseWoo },
  wix: { fetch: fetchWixFeed, normalise: normaliseWix },
};

/** The shops named on the command line, or all of them. */
function selectShops(ids: string[]): Shop[] {
  if (ids.length === 0) return [...SHOPS];
  const unknown = ids.filter((id) => !SHOPS.some((shop) => shop.id === id));
  if (unknown.length > 0) {
    const known = SHOPS.map((shop) => shop.id).join(", ");
    throw new Error(`Unknown shop id: ${unknown.join(", ")}. Known ids: ${known}`);
  }
  return SHOPS.filter((shop) => ids.includes(shop.id));
}

function percent(part: number, whole: number): string {
  return whole === 0 ? "-" : `${Math.round((part / whole) * 100)}%`;
}

/** Prints how much of a shop's catalogue got a pack size, per category. */
function report(shop: Shop, snapshot: ShopSnapshot, skipped: number): void {
  const { offers, bundles } = snapshot;
  const sized = offers.filter((offer) => offer.packSize);
  const flagged = offers.filter((offer) => offer.packSizeFlags.length > 0);
  console.log(
    `${shop.name}: ${offers.length} offers, ${bundles.length} bundles, ${skipped} skipped. ` +
      `Pack size read on ${sized.length} (${percent(sized.length, offers.length)}), ${flagged.length} flagged.`,
  );
  const byCategory = Map.groupBy(offers, (offer) => offer.category ?? "(none)");
  for (const [category, group] of [...byCategory].sort((a, b) => b[1].length - a[1].length)) {
    const groupSized = group.filter((offer) => offer.packSize).length;
    console.log(
      `  ${category.padEnd(18)} ${String(group.length).padStart(4)}  sized ${percent(groupSized, group.length)}`,
    );
  }
}

/** Rebuilds snapshots and history from the saved feeds. Contacts no shop. */
async function normalise(shops: Shop[]): Promise<void> {
  const contents = await readBundleContents();
  for (const shop of shops) {
    const raw = await loadLatestRaw(shop.id);
    if (!raw) {
      console.warn(`${shop.name}: nothing crawled yet`);
      continue;
    }
    const result = ADAPTERS[shop.platform].normalise(shop, raw.items, raw.date);
    const { snapshot, warnings } = applyBundleContents(result.snapshot, contents);
    await writeSnapshot(snapshot);
    await writeHistory(recordSnapshot(await readHistory(shop.id), snapshot));
    report(shop, snapshot, result.skipped);
    for (const warning of warnings) console.warn(`  Bundle contents: ${warning}`);
  }
}

/** Fetches each shop's feed through the paced browser, then normalises it. */
async function crawl(shops: Shop[]): Promise<void> {
  const browser = await openPacedBrowser();
  try {
    for (const shop of shops) {
      const checkpoint = await openCheckpoint(shop.id);
      const products = await ADAPTERS[shop.platform].fetch(browser, shop.domain, checkpoint);
      await saveRaw(shop.id, products);
      console.log(`${shop.name}: ${products.length} records fetched`);
    }
  } finally {
    await browser.close();
  }
  await normalise(shops);
}

/** Writes a report on how listings match across all shops. Contacts no shop. */
async function review(): Promise<void> {
  const snapshots = await Promise.all(SHOPS.map((shop) => readSnapshot(shop.id)));
  const offers = snapshots.flatMap((snapshot) => snapshot?.offers ?? []);
  console.log(`Wrote ${await writeReview("matching.md", buildMatchingReview(offers))}`);
}

const [command, ...ids] = process.argv.slice(2);
if (command === "crawl") {
  await crawl(selectShops(ids));
} else if (command === "normalise") {
  await normalise(selectShops(ids));
} else if (command === "review") {
  await review();
} else {
  console.error("Usage: node crawler/run.ts <crawl|normalise|review> [shop ids]");
  process.exitCode = 1;
}
