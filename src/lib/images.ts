/** One switch for the whole site. Off shows drawn packs only and loads nothing from anyone. */
export const HOTLINK_IMAGES = true;

const SHOPIFY_HOST = "cdn.shopify.com";
const WIX_HOST = "static.wixstatic.com";
const WIX_SIZE = /\/v1\/(fit|fill)\/w_\d+,h_\d+/;

/**
 * The address of a shop's picture at a small size, or null when it should not
 * be loaded. Only pictures on a platform's image network are used. One on a
 * shop's own server, ex. a WooCommerce shop, is left alone, since every visit
 * here would hit that shop.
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
  return null;
}
