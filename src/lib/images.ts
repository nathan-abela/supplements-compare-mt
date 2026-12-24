/** One switch for the whole site. Off shows drawn packs only and loads nothing from anyone. */
export const HOTLINK_IMAGES = true;

const SHOPIFY_HOST = "cdn.shopify.com";
const WIX_HOST = "static.wixstatic.com";
const WIX_SIZE = /\/v1\/(fit|fill)\/w_\d+,h_\d+/;

/**
 * Shops that serve pictures from their own server, loaded only at the small
 * size they made. By domain, whether or not the shop writes "www" before it.
 */
const SHOP_HOSTS = new Set(["maltaelitesupps.com", "supplementsmalta.com", "maltanutrition.com"]);
/** How WordPress and OpenCart name a resized copy, ex. "whey-300x300.webp". */
const RESIZED_COPY = /-(\d+)x(\d+)\.\w+$/;

/**
 * Who serves the pictures, as the privacy page names them. Keep it in step
 * with the hosts above.
 */
export const PICTURE_SOURCES: readonly string[] = [
  "Shopify",
  "Wix",
  "Malta Elite Supps",
  "Supplements Malta",
  "Malta Nutrition",
];

/**
 * Whether a picture comes from a platform's image network. Those are preferred,
 * since loading one puts no work on a shop's own server.
 */
export function isOnImageNetwork(imageUrl: string | null): boolean {
  if (!imageUrl) return false;
  const { hostname } = new URL(imageUrl);
  return hostname === SHOPIFY_HOST || hostname === WIX_HOST;
}

/**
 * The address of a shop's picture at a small size, or null when it should not
 * be loaded. A platform's image network resizes on request. A shop's own
 * server is only asked for a resized copy it already made, never for the
 * full-size file, and only when the shop is in `SHOP_HOSTS`.
 *
 * @param px The side of the square it is shown in, in CSS pixels. Twice that is asked for.
 */
export function thumbnailUrl(imageUrl: string | null, px: number): string | null {
  if (!HOTLINK_IMAGES || !imageUrl) return null;
  const url = new URL(imageUrl);
  const side = px * 2;
  if (url.hostname === SHOPIFY_HOST) {
    url.searchParams.set("width", String(side));
    return url.href;
  }
  if (url.hostname === WIX_HOST) {
    return imageUrl.replace(WIX_SIZE, `/v1/$1/w_${side},h_${side}`);
  }
  const domain = url.hostname.replace(/^www\./, "");
  if (SHOP_HOSTS.has(domain) && RESIZED_COPY.test(url.pathname)) return imageUrl;
  return null;
}

/**
 * The largest side a picture can be shown at, in CSS pixels, up to `wanted`.
 * An image network makes any size. A shop's own copy stops at the pixels it
 * has, since that server is never asked for a larger file. Null when the
 * picture is not loaded at all.
 */
export function largestSide(imageUrl: string | null, wanted: number): number | null {
  if (!imageUrl || thumbnailUrl(imageUrl, wanted) === null) return null;
  if (isOnImageNetwork(imageUrl)) return wanted;
  const copy = RESIZED_COPY.exec(new URL(imageUrl).pathname);
  return copy ? Math.min(wanted, Number(copy[1]), Number(copy[2])) : null;
}
