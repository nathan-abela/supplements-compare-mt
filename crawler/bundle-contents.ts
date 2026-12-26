import { readFile } from "node:fs/promises";
import path from "node:path";

import * as z from "zod";

import { BundleItemSchema } from "../src/lib/model/offer-schema.ts";
import type { ShopSnapshot } from "../src/lib/model/offer-schema.ts";
import { SHOP_IDS } from "../src/lib/model/shops.ts";
import { DATA_DIR } from "./data-dir.ts";

const FILE = path.join(DATA_DIR, "bundle-contents.json");

const bundleId = z
  .string()
  .refine((id) => SHOP_IDS.some((shop) => id.startsWith(`${shop}:`)), "Not a known shop's bundle");

/** What each bundle holds, by bundle id. A bundle whose contents are not known is left out. */
export const BundleContentsSchema = z.record(bundleId, z.array(BundleItemSchema).min(1));

export type BundleContents = z.infer<typeof BundleContentsSchema>;

/** Reads the hand-written `data/bundle-contents.json`. */
export async function readBundleContents(): Promise<BundleContents> {
  return BundleContentsSchema.parse(JSON.parse(await readFile(FILE, "utf8")));
}

/**
 * Fills in the items of a shop's bundles. A bundle with an item the shop no
 * longer lists keeps no items at all, since a part of its contents would give
 * a wrong price for buying the singles.
 */
export function applyBundleContents(
  snapshot: ShopSnapshot,
  contents: BundleContents,
): { snapshot: ShopSnapshot; warnings: string[] } {
  const offerIds = new Set(snapshot.offers.map((offer) => offer.id));
  const bundleIds = new Set(snapshot.bundles.map((bundle) => bundle.id));
  const warnings = Object.keys(contents)
    .filter((id) => id.startsWith(`${snapshot.shop}:`) && !bundleIds.has(id))
    .map((id) => `${id} is in bundle-contents.json but the shop has no such bundle`);

  const bundles = snapshot.bundles.map((bundle) => {
    const items = contents[bundle.id] ?? [];
    const missing = items.flatMap(({ offerId }) =>
      offerId !== null && !offerIds.has(offerId) ? [offerId] : [],
    );
    if (missing.length === 0) return { ...bundle, items };
    warnings.push(`${bundle.id} left without items, no offer ${missing.join(", ")}`);
    return { ...bundle, items: [] };
  });
  return { snapshot: { ...snapshot, bundles }, warnings };
}
