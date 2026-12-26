/**
 * The shops that are compared. `id` prefixes every offer id and names the shop's
 * files under `data`, so changing one needs a migration of those files.
 * `platform` decides which crawler reads the shop.
 */
export const SHOPS = [
  { id: "protein-malta", name: "Protein Malta", domain: "proteinmalta.com", platform: "shopify" },
  {
    id: "malta-elite-supps",
    name: "Malta Elite Supps",
    domain: "maltaelitesupps.com",
    platform: "woocommerce",
  },
  { id: "j-supps", name: "J Supps Malta", domain: "jsuppsmalta.com", platform: "wix" },
  { id: "prime-health", name: "Prime Health", domain: "primehealth.mt", platform: "shopify" },
  { id: "boost", name: "Boost", domain: "boost.com.mt", platform: "shopify" },
  {
    id: "supplemented-malta",
    name: "Supplemented Malta",
    domain: "supplementedmalta.com",
    platform: "shopify",
  },
  {
    id: "supplements-malta",
    name: "Supplements Malta",
    domain: "supplementsmalta.com",
    platform: "woocommerce",
  },
  {
    id: "malta-nutrition",
    name: "Malta Nutrition",
    domain: "maltanutrition.com",
    platform: "opencart",
  },
  { id: "titan-fuel", name: "Titan Fuel", domain: "titanfuelmt.com", platform: "shopify" },
  {
    id: "top-supplements-malta",
    name: "Top Supplements Malta",
    domain: "topsupplementsmalta.com",
    platform: "wix",
  },
  { id: "xxl-nutrition", name: "XXL Nutrition Malta", domain: "xxlmalta.com", platform: "shopify" },
] as const;

export type Shop = (typeof SHOPS)[number];
export type ShopId = Shop["id"];

export const SHOP_IDS = SHOPS.map((shop) => shop.id) as [ShopId, ...ShopId[]];

/**
 * Shops that show an old price on nearly everything they sell, so it says
 * nothing about a reduction. The site shows their prices without it, and the
 * snapshots keep what the shop states.
 */
export const SHOPS_ALWAYS_REDUCED: ReadonlySet<ShopId> = new Set<ShopId>(["malta-nutrition"]);

/**
 * Shops that use sale posters as product pictures, with a price and free gifts
 * drawn on them. Another shop's picture of the same product is used first.
 */
export const SHOPS_WITH_POSTERS: ReadonlySet<ShopId> = new Set<ShopId>(["j-supps"]);

/** Throws for an id that is not in SHOPS, which only untyped input can cause. */
export function shopById(id: ShopId): Shop {
  const shop = SHOPS.find((candidate) => candidate.id === id);
  if (!shop) throw new Error(`Unknown shop id: ${id}`);
  return shop;
}

function parseLink(text: string): URL | null {
  try {
    return new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}

/**
 * Finds the shop a pasted product link belongs to, with or without the
 * protocol and "www". Null for any other text.
 */
export function shopByUrl(url: string): Shop | null {
  const host = parseLink(url)?.hostname.replace(/^www\./, "");
  return SHOPS.find((shop) => shop.domain === host) ?? null;
}

/**
 * What every link to one listing shares: the shop's domain and the path,
 * without a trailing slash or the Shopify collection it was opened from. Null
 * for text that is not a link to a known shop.
 */
export function listingKey(url: string): string | null {
  const shop = shopByUrl(url);
  const link = parseLink(url);
  if (!shop || !link) return null;
  const path = link.pathname.toLowerCase().replace(/\/+$/, "");
  const listing =
    shop.platform === "shopify" ? path.replace(/^\/collections\/[^/]+(?=\/products\/)/, "") : path;
  return shop.domain + listing;
}
