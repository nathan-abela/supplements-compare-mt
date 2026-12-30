/** One switch for the whole site. Off shows drawn packs only and loads nothing from anyone. */
export const HOTLINK_IMAGES = true;

const SHOPIFY_HOST = "cdn.shopify.com";
const WIX_HOST = "static.wixstatic.com";
const WIX_SIZE = /\/v1\/(fit|fill)\/w_\d+,h_\d+/;

/**
 * Shops that serve pictures from their own server. The crawler saves only the
 * small copy the shop made, never the full-size file. By domain, whether or
 * not the shop writes "www" before it.
 */
const SHOP_HOSTS = new Set(["maltaelitesupps.com", "supplementsmalta.com", "maltanutrition.com"]);
/** How WordPress and OpenCart name a resized copy, ex. "whey-300x300.webp". */
const RESIZED_COPY = /-(\d+)x(\d+)\.\w+$/;
/** The widest small copy a shop makes, in pixels, for one whose name has no size. */
const COPY_SIDE = 300;
/**
 * How the crawler notes a larger copy of a shop's picture: the size in that
 * copy's name, ex. "#600x600", or only the width of a file without a size in
 * its name, ex. "#500". A server never sees what follows the "#".
 */
const LARGER_COPY = /^#(\d+)(?:x\d+)?$/;

/** A shop's own copy to show at a size, and how large that copy can be shown, in CSS pixels. */
function shopCopy(url: URL, px: number): { href: string; side: number } {
  const [, width = COPY_SIDE, height = COPY_SIDE] = RESIZED_COPY.exec(url.pathname) ?? [];
  const small = Math.min(Number(width), Number(height));
  const href = url.href.replace(url.hash, "");
  const [note, largerWidth] = LARGER_COPY.exec(url.hash) ?? [];
  if (!note || px <= small) return { href, side: small };
  const size = note.includes("x") ? note.replace("#", "-") : "";
  return { href: href.replace(/-\d+x\d+(?=\.\w+$)/, size), side: Number(largerWidth) };
}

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
 * The address of a shop's picture at a size, or null when it should not be
 * loaded. A platform's image network resizes on request. A shop's own server
 * is asked for its small copy, or for its larger one when the small one is not
 * enough, and only when the shop is in `SHOP_HOSTS`.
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
  return SHOP_HOSTS.has(url.hostname.replace(/^www\./, "")) ? shopCopy(url, px).href : null;
}

/**
 * The largest side a picture can be shown at, in CSS pixels, up to `wanted`.
 * An image network makes any size. A shop's own copies stop at the pixels they
 * have, since that server is never asked for the full-size file. Null when the
 * picture is not loaded at all.
 */
export function largestSide(imageUrl: string | null, wanted: number): number | null {
  if (!imageUrl || thumbnailUrl(imageUrl, wanted) === null) return null;
  if (isOnImageNetwork(imageUrl)) return wanted;
  return Math.min(wanted, shopCopy(new URL(imageUrl), wanted).side);
}
