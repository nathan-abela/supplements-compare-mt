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
] as const;

export type Shop = (typeof SHOPS)[number];
export type ShopId = Shop["id"];

export const SHOP_IDS = SHOPS.map((shop) => shop.id) as [ShopId, ...ShopId[]];

/** Throws for an id that is not in SHOPS, which only untyped input can cause. */
export function shopById(id: ShopId): Shop {
  const shop = SHOPS.find((candidate) => candidate.id === id);
  if (!shop) throw new Error(`Unknown shop id: ${id}`);
  return shop;
}

/**
 * Finds the shop a pasted product link belongs to, with or without "www".
 * Null for any other text.
 */
export function shopByUrl(url: string): Shop | null {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  return SHOPS.find((shop) => shop.domain === host) ?? null;
}
