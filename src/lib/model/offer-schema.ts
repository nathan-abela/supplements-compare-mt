import * as z from "zod";

import { CATEGORY_IDS } from "./categories.ts";
import { SHOP_IDS } from "./shops.ts";
import { FORMS, PACK_SIZE_FLAGS, UNIT_FAMILIES } from "./units.ts";
import type { PackSize } from "./units.ts";

/** Money is stored as whole cents, so prices never pick up rounding errors. */
const cents = z.int().positive();
/** Lower-case words joined by single hyphens, ex. "an-creatine-500g". */
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Checks stored data against `PackSize`, which documents the units. */
export const PackSizeSchema = z.object({
  family: z.enum(UNIT_FAMILIES),
  amount: z.number().positive(),
  each: z.object({ value: z.number().positive(), unit: z.enum(["g", "ml"]) }).optional(),
}) satisfies z.ZodType<PackSize>;

/** One flavour of an offer. Flavours share the offer's pack size but not its stock. */
export const FlavourSchema = z.object({
  name: z.string().min(1),
  inStock: z.boolean(),
  /** What this flavour costs. Left out when that is the offer's own price. */
  priceCents: cents.optional(),
  /** The flavour's own picture. Left out when the shop shows the same one for another flavour. */
  imageUrl: z.url().optional(),
});

/**
 * One listing in one pack size at one shop. Flavours picked on the listing's
 * own page are collapsed into it. A shop that lists each flavour on its own
 * has one offer per flavour, all with the same `productKey`.
 */
export const OfferSchema = z
  .object({
    /**
     * The shop id, the shop's own product handle and, when needed, the pack label,
     * ex. "protein-malta:creatine-monohydrate:500g". History is keyed on it.
     */
    id: z.string().min(1),
    shop: z.enum(SHOP_IDS),
    url: z.url(),
    /** As the shop writes it. Not cleaned up. */
    title: z.string().min(1),
    brand: z.string().min(1).nullable(),
    category: z.enum(CATEGORY_IDS).nullable(),
    form: z.enum(FORMS).nullable(),
    /** Null when the shop states no size, so the offer has no unit price. */
    packSize: PackSizeSchema.nullable(),
    packSizeFlags: z.array(z.enum(PACK_SIZE_FLAGS)),
    /** Empty when the shop sells a single unflavoured version. */
    flavours: z.array(FlavourSchema),
    /** The cheapest flavour that is in stock, or the cheapest of all when none is. */
    priceCents: cents,
    /** The shop's own "was" price. Null when the offer is not reduced. */
    compareAtCents: cents.nullable(),
    /** True when at least one flavour can be bought. */
    inStock: z.boolean(),
    imageUrl: z.url().nullable(),
    /**
     * Brand, product name and pack size as one slug, the same at every shop and in
     * every flavour, ex. "applied-nutrition-critical-whey-2kg". Null without a brand.
     */
    productKey: slug.nullable(),
  })
  .refine((offer) => offer.compareAtCents === null || offer.compareAtCents > offer.priceCents, {
    path: ["compareAtCents"],
    error: "compareAtCents must be above priceCents",
  });

/** One of the products a buyer can pick for a line of a bundle. */
export const BundleChoiceSchema = z.object({
  /** The product's key at any shop. Null when no shop is known to sell it, ex. a shaker with the shop's own print. */
  productKey: slug.nullable(),
  /** What it is, in the bundle's own words without the flavour. */
  label: z.string().min(1),
});

/** One line of a bundle's contents. */
export const BundleItemSchema = z.object({
  /**
   * The same shop's own listing of the item, which gives it a single price.
   * Any flavour's listing will do. Null when the shop does not sell the item
   * on its own, ex. a free shaker.
   */
  offerId: z.string().min(1).nullable(),
  /** What the item is, in the bundle's own words. Shown when there is no listing to name it. */
  label: z.string().min(1),
  quantity: z.int().positive(),
  /** What the buyer picks from, for a line that is no fixed product, ex. "Free sample". */
  choices: z.array(BundleChoiceSchema).min(1).optional(),
});

/** Several products sold together at one price. */
export const BundleSchema = z.object({
  /** Built like an offer id, without a pack label. */
  id: z.string().min(1),
  shop: z.enum(SHOP_IDS),
  url: z.url(),
  title: z.string().min(1),
  priceCents: cents,
  /** The shop's own "was" price. Null when the bundle is not reduced. */
  compareAtCents: cents.nullable(),
  inStock: z.boolean(),
  imageUrl: z.url().nullable(),
  /** What the bundle holds. Empty until the contents are entered by hand. */
  items: z.array(BundleItemSchema),
});

/** Everything one crawl of one shop found. */
export const ShopSnapshotSchema = z
  .object({
    shop: z.enum(SHOP_IDS),
    /** The day the shop's feed was fetched, not the day it was normalised. */
    checkedAt: z.iso.date(),
    offers: z.array(OfferSchema),
    bundles: z.array(BundleSchema),
  })
  .superRefine((snapshot, context) => {
    const seen = new Set<string>();
    for (const [index, entry] of [...snapshot.offers, ...snapshot.bundles].entries()) {
      if (entry.shop !== snapshot.shop) {
        context.addIssue({
          code: "custom",
          message: `${entry.id} belongs to ${entry.shop}`,
          path: [index],
        });
      }
      if (seen.has(entry.id)) {
        context.addIssue({ code: "custom", message: `Duplicate id ${entry.id}`, path: [index] });
      }
      seen.add(entry.id);
    }
  });

/** The state of one offer from `date` until the next point. */
export const PricePointSchema = z.object({
  date: z.iso.date(),
  priceCents: cents,
  compareAtCents: cents.nullable(),
  inStock: z.boolean(),
  /** A hand-written remark, ex. "Black Friday". */
  note: z.string().min(1).optional(),
});

/** Price points per offer id, oldest first. A point is added only when something changed. */
export const ShopHistorySchema = z.object({
  shop: z.enum(SHOP_IDS),
  offers: z.record(z.string().min(1), z.array(PricePointSchema).min(1)),
});

export type Flavour = z.infer<typeof FlavourSchema>;
export type Offer = z.infer<typeof OfferSchema>;
export type Bundle = z.infer<typeof BundleSchema>;
export type BundleItem = z.infer<typeof BundleItemSchema>;
export type ShopSnapshot = z.infer<typeof ShopSnapshotSchema>;
export type PricePoint = z.infer<typeof PricePointSchema>;
export type ShopHistory = z.infer<typeof ShopHistorySchema>;
