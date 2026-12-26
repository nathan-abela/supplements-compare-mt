import type { Catalogue, Product } from "./catalogue.ts";
import { listingKey } from "../model/shops.ts";

/** A catalogue without what the browser can work out or never reads. Plain JSON. */
export interface CatalogueFile extends Omit<Catalogue, "productKeysByListing"> {
  /** The listings whose products `keysByShownListing` does not get right, ex. a dearer flavour's page. */
  otherListings: Catalogue["productKeysByListing"];
}

/** What `productKeysByListing` would hold if each shop had only the listing its price is from. */
function keysByShownListing(products: Product[]): Catalogue["productKeysByListing"] {
  const keysByListing: Catalogue["productKeysByListing"] = {};
  for (const { key, shops } of products) {
    for (const { url } of shops) {
      const listing = listingKey(url);
      if (listing) (keysByListing[listing] ??= []).push(key);
    }
  }
  return keysByListing;
}

/**
 * The catalogue as it is sent to the browser. Of `productKeys` only the
 * listings that bundles hold are kept, since only bundles look products up by
 * offer id.
 */
export function packCatalogue({
  productKeysByListing,
  productKeys,
  ...rest
}: Catalogue): CatalogueFile {
  const inBundles = new Set(rest.bundles.flatMap(({ items }) => items.map((item) => item.offerId)));
  const shown = keysByShownListing(rest.products);
  return {
    ...rest,
    productKeys: Object.fromEntries(
      Object.entries(productKeys).filter(([offerId]) => inBundles.has(offerId)),
    ),
    otherListings: Object.fromEntries(
      Object.entries(productKeysByListing).filter(
        ([listing, keys]) => keys?.join(" ") !== shown[listing]?.join(" "),
      ),
    ),
  };
}

/** Undoes `packCatalogue`, apart from the `productKeys` it left out. */
export function unpackCatalogue({ otherListings, ...rest }: CatalogueFile): Catalogue {
  return {
    ...rest,
    productKeysByListing: { ...keysByShownListing(rest.products), ...otherListings },
  };
}
