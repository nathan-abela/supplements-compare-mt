import type { Catalogue, FlavourPrice, Product, ShopPrice } from "./catalogue.ts";
import { listingKey } from "../model/shops.ts";

/**
 * A flavour by its place in the product's `flavours`, with only what differs
 * from the shop's own price, stock and page. The place alone when nothing does.
 */
type PackedFlavour = number | ({ at: number } & Partial<Omit<FlavourPrice, "name">>);

interface PackedShop extends Omit<ShopPrice, "flavours"> {
  flavours?: PackedFlavour[];
}

interface PackedProduct extends Omit<Product, "shops"> {
  shops: PackedShop[];
}

/** A catalogue without what the browser can work out or never reads. Plain JSON. */
export interface CatalogueFile extends Omit<Catalogue, "products" | "productKeysByListing"> {
  products: PackedProduct[];
  /** The listings whose products `keysByShownListing` does not get right, ex. a dearer flavour's page. */
  otherListings: Catalogue["productKeysByListing"];
}

function packShop({ flavours, ...shop }: ShopPrice, names: string[]): PackedShop {
  if (!flavours) return shop;
  return {
    ...shop,
    flavours: flavours.map(({ name, priceCents, inStock, url }) => {
      const differs = {
        ...(priceCents !== shop.priceCents && { priceCents }),
        ...(inStock !== shop.inStock && { inStock }),
        ...(url !== shop.url && { url }),
      };
      const at = names.indexOf(name);
      return Object.keys(differs).length > 0 ? { at, ...differs } : at;
    }),
  };
}

function unpackShop({ flavours, ...shop }: PackedShop, names: string[]): ShopPrice {
  if (!flavours) return shop;
  const { priceCents, inStock, url } = shop;
  return {
    ...shop,
    flavours: flavours.map((packed) => {
      const { at, ...differs } = typeof packed === "number" ? { at: packed } : packed;
      return { name: names[at], priceCents, inStock, url, ...differs };
    }),
  };
}

/** What `productKeysByListing` would hold if each shop had only the listings its prices are from. */
function keysByShownListing(products: Product[]): Catalogue["productKeysByListing"] {
  const keysByListing: Catalogue["productKeysByListing"] = {};
  for (const { key, shops } of products) {
    for (const { url, flavours = [] } of shops) {
      for (const shown of new Set([url, ...flavours.map((flavour) => flavour.url)])) {
        const listing = listingKey(shown);
        if (listing) (keysByListing[listing] ??= []).push(key);
      }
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
  products,
  ...rest
}: Catalogue): CatalogueFile {
  const inBundles = new Set(rest.bundles.flatMap(({ items }) => items.map((item) => item.offerId)));
  const shown = keysByShownListing(products);
  return {
    ...rest,
    products: products.map((product) => ({
      ...product,
      shops: product.shops.map((shop) => packShop(shop, product.flavours)),
    })),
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
export function unpackCatalogue({ otherListings, products, ...rest }: CatalogueFile): Catalogue {
  const unpacked = products.map((product) => ({
    ...product,
    shops: product.shops.map((shop) => unpackShop(shop, product.flavours)),
  }));
  return {
    ...rest,
    products: unpacked,
    productKeysByListing: { ...keysByShownListing(unpacked), ...otherListings },
  };
}
