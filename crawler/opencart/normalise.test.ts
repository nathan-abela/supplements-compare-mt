import { describe, expect, it } from "vite-plus/test";

import type { ShopSnapshot } from "../../src/lib/model/offer-schema.ts";
import type { Shop } from "../../src/lib/model/shops.ts";
import type { PacedBrowser } from "../browser.ts";
import type { NormaliseResult } from "../offer-parts.ts";
import type { Checkpoint } from "../raw-store.ts";
import { extractListingPage, fetchOpenCartFeed } from "./feed.ts";
import { normaliseOpenCart } from "./normalise.ts";

const SITE = "https://www.maltanutrition.com";
const IMAGE = `${SITE}/image/cache/catalog/products/whey-228x228.jpg`;
const SHOP = {
  id: "malta-nutrition",
  name: "Malta Nutrition",
  domain: "maltanutrition.com",
  platform: "opencart",
} as unknown as Shop;

function item(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "1",
    handle: "gold_standard_2kg_vanilla",
    name: "Optimum Nutrition > Gold Standard 100% Whey 2kg Vanilla Ice Cream",
    excerpt: "",
    price: 74.99,
    oldPrice: 90.5,
    availability: "In Stock",
    imageUrl: IMAGE,
    categories: ["protein"],
    ...patch,
  };
}

function normalise(...items: Record<string, unknown>[]): NormaliseResult {
  return normaliseOpenCart(SHOP, items, "2026-12-24");
}

function firstOffer(patch: Record<string, unknown>): ShopSnapshot["offers"][number] | undefined {
  return normalise(item(patch)).snapshot.offers[0];
}

/** One product of a category page, as OpenCart's theme writes it. */
function card(patch: Partial<Record<"id" | "href" | "name" | "price" | "stock", string>> = {}) {
  const {
    id = "7",
    href = `${SITE}/protein/whey`,
    name = "USN > Whey 2kg",
    price = `<span class="price-new">1,059.00€</span> <span class="price-old">1,108.83€</span>`,
    stock = "In Stock",
  } = patch;
  return `<div class="product-layout product-list col-xs-12"><div class="product-thumb">
    <div class="image"><a href="${href}"><img src="${IMAGE}" alt="" /></a></div>
    <h4><a href="${href}">${name}</a></h4> <p>Whey &amp; more..</p>
    <p class="price">  <b>Price: </b>${price} <!-- <span class="price-tax">Ex Tax: 1.00€</span> --> </p>
    <p> Availability:  ${stock}
    </p><button onclick="wishlist.add('${id}');"></button></div></div>`;
}

function page(cards: string[], total = cards.length, pages = 1): string {
  return `<div class="row">${cards.join("")}</div>Showing 1 to ${cards.length} of ${total} (${pages} Pages)`;
}

describe("extractListingPage", () => {
  it("reads every fact of a listed product", () => {
    expect(extractListingPage(page([card()], 207, 11), "protein")).toEqual({
      total: 207,
      pages: 11,
      products: [
        {
          id: "7",
          handle: "whey",
          name: "USN > Whey 2kg",
          excerpt: "Whey & more..",
          price: 1059,
          oldPrice: 1108.83,
          availability: "In Stock",
          imageUrl: IMAGE,
        },
      ],
    });
  });

  it("reads a price that is not reduced", () => {
    const [product] = extractListingPage(page([card({ price: "12.50€" })]), "protein").products;
    expect(product).toMatchObject({ price: 12.5, oldPrice: null });
  });

  it("keeps a slash in a handle and decodes the name", () => {
    const html = page([card({ href: `${SITE}/food/xylitol_/500g`, name: "PN &gt; A&amp;B" })]);
    expect(extractListingPage(html, "food").products[0]).toMatchObject({
      handle: "xylitol_/500g",
      name: "PN > A&B",
    });
  });

  it("keeps a handle with a bare percent sign as the shop writes it", () => {
    const html = page([card({ href: `${SITE}/food/colostrum_30_%_igg` })]);
    expect(extractListingPage(html, "food").products[0]?.handle).toBe("colostrum_30_%_igg");
  });

  it("reads the reduced products' own way of writing a price", () => {
    const price = `<span class="price-new">Price:150.00€</span> <span class="price-old">236.00€</span>`;
    const [product] = extractListingPage(page([card({ price })]), "protein").products;
    expect(product).toMatchObject({ price: 150, oldPrice: 236 });
  });

  it("gives no handle to a product the shop links by number", () => {
    const html = page([card({ href: `${SITE}/protein?product_id=7` })]);
    expect(extractListingPage(html, "protein").products[0]?.handle).toBeNull();
  });

  it("throws on a page that is not a listing", () => {
    expect(() => extractListingPage("<html>Are you human?</html>", "protein")).toThrow();
  });
});

describe("fetchOpenCartFeed", () => {
  const WHEY = card();
  const BAR = card({ id: "8", href: `${SITE}/protein/bar`, name: "PN > Bar 50g" });
  const NEW = card({ id: "9", href: `${SITE}/new`, name: "PN > New 1kg" });
  const GONE = card({ id: "10", href: `${SITE}/gone`, stock: "Out of Stock" });

  function pageAt(url: string): string {
    if (url.endsWith("special")) return page([NEW], 3, 3);
    if (url.endsWith("special&page=2")) return page([GONE], 3, 3);
    if (url.endsWith("/protein")) return page([WHEY], 2, 2);
    return page([url.endsWith("?page=2") ? BAR : WHEY]);
  }

  function shopWith(loaded: string[]): PacedBrowser {
    return {
      getText: (url) => {
        loaded.push(url);
        return Promise.resolve(pageAt(url));
      },
      getJson: () => Promise.reject(new Error("not used")),
      close: () => Promise.resolve(),
    };
  }

  function memoryCheckpoint(): Checkpoint {
    const saved = new Map<string, unknown>();
    return {
      get: (key) => saved.get(key),
      set: (key, value) => {
        saved.set(key, value);
        return Promise.resolve();
      },
    };
  }

  it("reads every page once and merges a product listed in several categories", async () => {
    const loaded: string[] = [];
    const checkpoint = memoryCheckpoint();
    const items = await fetchOpenCartFeed(shopWith(loaded), SHOP.domain, checkpoint);
    expect(items).toMatchObject([
      { id: "7", categories: expect.arrayContaining(["protein", "accessories"]) as string[] },
      { id: "8", handle: "bar", categories: ["protein"] },
      { id: "9", handle: "new", categories: [] },
      { id: "10", handle: "gone", categories: [] },
    ]);
    expect(new Set(loaded).size).toBe(loaded.length);
    expect(loaded.filter((url) => url.includes("special"))).toHaveLength(2);

    const again: string[] = [];
    expect(await fetchOpenCartFeed(shopWith(again), SHOP.domain, checkpoint)).toEqual(items);
    expect(again).toEqual([]);
  });
});

describe("normaliseOpenCart", () => {
  it("turns a listing into one offer with its flavour", () => {
    expect(normalise(item()).snapshot.offers).toEqual([
      {
        id: "malta-nutrition:gold_standard_2kg_vanilla",
        shop: "malta-nutrition",
        url: `${SITE}/gold_standard_2kg_vanilla`,
        title: "Optimum Nutrition Gold Standard 100% Whey 2kg",
        brand: "Optimum Nutrition",
        category: "protein",
        form: "powder",
        packSize: { family: "weight", amount: 2000 },
        packSizeFlags: [],
        flavours: [{ name: "Vanilla Ice Cream", inStock: true }],
        priceCents: 7499,
        compareAtCents: 9050,
        inStock: true,
        imageUrl: IMAGE,
        productKey: "optimum-nutrition-gold-standard-whey-2kg",
      },
    ]);
  });

  it("takes what follows the size as the flavour, without its remark", () => {
    const name = "Dymatize > Elite 100% Whey (2.17kg) Rich Chocolate (New Larger Size)";
    expect(firstOffer({ name })).toMatchObject({
      title: "Dymatize Elite 100% Whey (2.17kg)",
      flavours: [{ name: "Rich Chocolate", inStock: true }],
      productKey: "dymatize-elite-whey-2-17kg",
    });
  });

  it("keeps a dose or a product word after the size in the title", () => {
    expect(firstOffer({ name: "PN > Dhea 100 Tabs X 50 Mg" })).toMatchObject({
      title: "Pure Nutrition Dhea 100 Tabs X 50 Mg",
      packSize: { family: "count", amount: 100 },
      packSizeFlags: [],
    });
    const shake = "Cellucor > C4 25g Protein Shake RTD Reeses";
    expect(firstOffer({ name: shake })?.title).toBe("Cellucor C4 25g Protein Shake RTD Reeses");
  });

  it("drops the shop's placeholder picture", () => {
    const imageUrl = `${SITE}/image/cache/no-image-228x228.png`;
    expect(firstOffer({ imageUrl })?.imageUrl).toBeNull();
  });

  it("reads stock from the shop's wording", () => {
    expect(firstOffer({ availability: "Only 1 Left!" })?.inStock).toBe(true);
    expect(firstOffer({ availability: "Out of Stock" })?.inStock).toBe(false);
  });

  it("writes out the brand the shop shortens to PN", () => {
    expect(firstOffer({ name: "PN > Pure Whey 908 Grams Cappuccino" })).toMatchObject({
      brand: "Pure Nutrition",
      title: "Pure Nutrition Pure Whey 908 Grams",
      flavours: [{ name: "Cappuccino", inStock: true }],
      packSize: { family: "weight", amount: 908 },
    });
  });

  it("keeps two products apart that share a handle or have none", () => {
    const { snapshot } = normalise(
      item({ id: "5416", handle: "rainbow" }),
      item({ id: "4278", handle: "rainbow" }),
      item({ id: "4162", handle: null }),
    );
    const byNumber = `${SITE}/index.php?route=product/product&product_id=`;
    expect(snapshot.offers.map(({ id, url }) => [id, url])).toEqual([
      ["malta-nutrition:product-4162", `${byNumber}4162`],
      ["malta-nutrition:rainbow", `${byNumber}4278`],
      ["malta-nutrition:rainbow-5416", `${byNumber}5416`],
    ]);
  });

  it.each([
    ["USN > Cookie Bar 60g Double Chocolate", ["protein"], "bars-snacks", "bar"],
    ["Nocco > BCAA (330ml) Miami", ["drinks"], "drinks", "drink"],
    ["USN > Creatine Anabolic 900g Cherry", ["supplements"], "creatine", "powder"],
    ["PN > Green Tea 500mg 60 caps", ["weight_management"], "weight-management", "capsules"],
    ["Optimum Nutrition > Amino Energy Bottle", ["accessories"], "accessories", "other"],
    ["Dymatize > ISO-100 Whey Isolate (600g) Vanilla", [], "protein", "powder"],
  ])("files %s by its name", (name, categories, category, form) => {
    expect(firstOffer({ name, categories })).toMatchObject({ category, form });
  });

  it("skips groceries", () => {
    const name = "Diet-Food > Bio Millet noodles (250g)";
    expect(normalise(item({ name, categories: ["weight_management"] })).skipped).toBe(1);
  });

  it("skips a listing without a price", () => {
    expect(normalise(item({ price: null }))).toMatchObject({ skipped: 1 });
  });
});
