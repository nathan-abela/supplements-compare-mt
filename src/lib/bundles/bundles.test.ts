import { describe, expect, it } from "vite-plus/test";

import {
  bundleByLink,
  bundlesWith,
  bySaving,
  compareBundles,
  contentsNote,
  packCount,
  priceBundles,
  relatedBundles,
  searchBundles,
} from "./bundles.ts";
import type { BundleSort } from "./bundles.ts";
import { buildCatalogue } from "../catalogue/catalogue.ts";
import type { Bundle, BundleItem, Offer } from "../model/offer-schema.ts";

function offer(handle: string, priceCents: number, patch: Partial<Offer> = {}): Offer {
  return {
    id: `j-supps:${handle}`,
    shop: "j-supps",
    url: "https://example.com",
    title: handle,
    brand: "Applied Nutrition",
    category: "pre-workout",
    form: "powder",
    packSize: { family: "weight", amount: 375 },
    packSizeFlags: [],
    flavours: [],
    priceCents,
    compareAtCents: null,
    inStock: true,
    imageUrl: null,
    productKey: null,
    ...patch,
  };
}

function bundle(handle: string, priceCents: number, items: BundleItem[], inStock = true): Bundle {
  return {
    id: `j-supps:${handle}`,
    shop: "j-supps",
    url: "https://example.com",
    title: handle,
    priceCents,
    compareAtCents: null,
    inStock,
    imageUrl: null,
    items,
  };
}

const ABE = "applied-nutrition-abe-preworkout-375g";
const abe = { offerId: "j-supps:abe-cherry", label: "ABE", quantity: 2 };
const shaker = { offerId: null, label: "Shaker", quantity: 1 };

const elsewhere = (shop: Offer["shop"], priceCents: number, inStock: boolean) => ({
  shop,
  checkedAt: "2026-12-23",
  offers: [
    {
      ...offer("abe", priceCents, { title: "ABE Preworkout 375g", productKey: ABE, inStock }),
      id: `${shop}:abe`,
      shop,
    },
  ],
  bundles: [],
});

const catalogue = buildCatalogue([
  elsewhere("boost", 2500, true),
  elsewhere("prime-health", 2000, false),
  elsewhere("protein-malta", 3200, true),
  {
    shop: "j-supps",
    checkedAt: "2026-12-23",
    offers: [
      offer("abe-cherry", 3495, { title: "ABE Preworkout Cherry 375g", productKey: ABE }),
      offer("abe-cola", 2995, { title: "ABE Preworkout Cola 375g", productKey: ABE }),
      offer("creatine", 2000, { packSize: { family: "weight", amount: 250 } }),
    ],
    bundles: [
      bundle("abe-twice", 4999, [abe, shaker]),
      bundle("stack", 4500, [
        { ...abe, quantity: 1 },
        { offerId: "j-supps:creatine", label: "Creatine", quantity: 1 },
      ]),
      bundle("dear", 7000, [abe]),
      bundle("unsure", 7000, [abe, shaker]),
      bundle("mystery", 3000, []),
      bundle("gone", 1000, [abe], false),
    ],
  },
]);
const priced = priceBundles(catalogue);
const find = (handle: string) => priced.find(({ bundle: { id } }) => id === `j-supps:${handle}`);

describe("priceBundles", () => {
  it("says when the shop has an item out of stock on its own", () => {
    const catalogueWithout = buildCatalogue([
      {
        shop: "j-supps",
        checkedAt: "2026-12-23",
        offers: [offer("creatine", 2000, { inStock: false })],
        bundles: [
          bundle("one", 1500, [{ offerId: "j-supps:creatine", label: "Creatine", quantity: 1 }]),
        ],
      },
    ]);
    expect(priceBundles(catalogueWithout)[0].lines[0].isSingleInStock).toBe(false);
  });

  it("prices an item at the shop's cheapest listing of its product", () => {
    const twice = find("abe-twice");
    expect(twice?.singlesCents).toBe(5990);
    expect(twice?.savingCents).toBe(991);
    expect(twice?.savingPercent).toBe(17);
    expect(twice?.lines[0]).toMatchObject({
      label: "ABE Preworkout 375g",
      singleCents: 2995,
      impliedCents: 2500,
      lineCents: 5990,
    });
  });

  it("names the cheapest shop that has an item in stock for less", () => {
    const stack = find("stack");
    expect(stack?.lines[0].cheaper).toMatchObject({ shop: "boost", priceCents: 2500 });
    expect(stack?.lines[1].cheaper).toBeNull();
    expect(stack?.singlesCents).toBe(4995);
    expect(stack?.anywhereCents).toBe(4500);
  });

  it("names another pack size that gives as much for less", () => {
    const tub = (handle: string, priceCents: number, amount: number, inStock = true): Offer =>
      offer(handle, priceCents, {
        title: `Creatine Monohydrate ${amount}g`,
        packSize: { family: "weight", amount },
        productKey: `applied-nutrition-creatine-${amount}g`,
        inStock,
      });
    const fourSmallTubs = (...others: Offer[]) =>
      priceBundles(
        buildCatalogue([
          {
            shop: "j-supps",
            checkedAt: "2026-12-23",
            offers: [tub("small", 1500, 200), ...others],
            bundles: [
              bundle("four", 4500, [{ offerId: "j-supps:small", label: "Creatine", quantity: 4 }]),
            ],
          },
        ]),
      )[0];
    const beaten = fourSmallTubs(tub("big", 4000, 900));
    expect(beaten.lines[0].otherSize?.plan).toMatchObject({ packs: 1, costCents: 4000 });
    expect(beaten).toMatchObject({ singlesCents: 6000, savingCents: 1500, anywhereCents: 4000 });
    // 700g is less than the bundle holds, so it takes two, and a tub out of stock is no way to buy it.
    expect(fourSmallTubs(tub("less", 4000, 700)).lines[0].otherSize).toBeNull();
    expect(fourSmallTubs(tub("gone", 100, 900, false)).lines[0].otherSize).toBeNull();
  });

  it("prices each pick at the cheapest shop with stock, outside the singles total", () => {
    const sample = {
      ...shaker,
      choices: [
        { productKey: ABE, label: "ABE" },
        { productKey: null, label: "Shop's own shaker" },
      ],
    };
    const [stack] = priceBundles({
      ...catalogue,
      bundles: [bundle("picks", 2000, [{ ...abe, quantity: 1 }, sample])],
    });
    expect(stack.lines[1].choices).toMatchObject([
      { label: "ABE", product: { key: ABE }, price: { shop: "boost", priceCents: 2500 } },
      { label: "Shop's own shaker", product: null, price: null },
    ]);
    expect(stack.singlesCents).toBe(2995);
  });

  it("leaves an item the shop does not sell out of the singles total", () => {
    expect(find("abe-twice")?.lines[1]).toMatchObject({
      label: "Shaker",
      product: null,
      singleCents: null,
      lineCents: null,
    });
  });

  it("gives a negative saving when the bundle costs more", () => {
    expect(find("dear")?.savingCents).toBe(-1010);
  });

  it("gives no saving when an unpriced item may make up the difference", () => {
    expect(find("unsure")).toMatchObject({ singlesCents: null, savingCents: null });
    expect(find("unsure")?.lines[0]).toMatchObject({ singleCents: 2995, impliedCents: null });
  });

  it("has no saving for a bundle whose contents are not known", () => {
    expect(find("mystery")).toMatchObject({ lines: [], singlesCents: null, savingCents: null });
  });
});

describe("compareBundles", () => {
  const titles = (sort: BundleSort): string[] =>
    priced.toSorted(compareBundles(sort)).map(({ bundle: { title } }) => title);

  it("keeps out of stock bundles last in both directions", () => {
    expect(titles({ key: "price", descending: false }).at(-1)).toBe("gone");
    expect(titles({ key: "price", descending: true }).at(-1)).toBe("gone");
    expect(titles({ key: "name", descending: true }).at(-1)).toBe("gone");
  });

  it("keeps bundles without a saving after the ones with one", () => {
    const smallestFirst = titles({ key: "saving", descending: false });
    expect(smallestFirst.slice(0, 3)).toEqual(["dear", "stack", "abe-twice"]);
    expect(smallestFirst.slice(3)).toEqual(["mystery", "unsure", "gone"]);
  });

  it("sorts by the singles total, with the bundles that have none after the rest", () => {
    const rest = ["mystery", "unsure", "gone"];
    expect(titles({ key: "singles", descending: false })).toEqual([
      "stack",
      "abe-twice",
      "dear",
      ...rest,
    ]);
    expect(titles({ key: "singles", descending: true })).toEqual([
      "abe-twice",
      "dear",
      "stack",
      ...rest,
    ]);
  });

  it("sorts the buyable ones by price and by name", () => {
    const buyable = priced.filter(({ bundle }) => bundle.inStock);
    const cheapest = buyable.toSorted((a, b) => a.bundle.priceCents - b.bundle.priceCents)[0];
    expect(titles({ key: "price", descending: false })[0]).toBe(cheapest.bundle.title);
    expect(titles({ key: "name", descending: false }).slice(0, 2)).toEqual(["abe-twice", "dear"]);
  });
});

describe("bySaving", () => {
  it("puts buyable bundles first, the biggest saving on top and unknown contents last", () => {
    expect(priced.toSorted(bySaving).map(({ bundle: { title } }) => title)).toEqual([
      "abe-twice",
      "stack",
      "dear",
      "mystery",
      "unsure",
      "gone",
    ]);
  });
});

describe("bundleByLink", () => {
  const stack = {
    ...bundle("stack", 4999, [abe]),
    url: "https://www.jsuppsmalta.com/product-page/stack",
  };

  it("finds a bundle by its shop page, however the link is written", () => {
    expect(bundleByLink([stack], "jsuppsmalta.com/product-page/stack/?ref=1#top")).toBe(stack);
  });

  it("finds nothing for another page of the shop or for plain words", () => {
    expect(bundleByLink([stack], "https://www.jsuppsmalta.com/product-page/other")).toBeNull();
    expect(bundleByLink([stack], "stack")).toBeNull();
  });
});

describe("bundlesWith", () => {
  it("finds the bundles that hold a product", () => {
    expect(
      bundlesWith(priced, new Set(["j-supps:creatine"])).map(({ bundle: { title } }) => title),
    ).toEqual(["stack"]);
    expect(bundlesWith(priced, new Set([ABE]))).toHaveLength(5);
  });
});

describe("searchBundles", () => {
  const listed = catalogue.products;
  const found = listed.filter(({ key }) => key === ABE);
  const ids = (text: string, products: typeof listed, shops: Offer["shop"][] = []) =>
    searchBundles(priced, { text, listed, found: products, shops }).map(
      ({ priced: { bundle: match } }) => match.id,
    );

  it("lists buyable bundles that hold the found product, lowest unit price first", () => {
    const [first] = searchBundles(priced, { text: "abe", listed, found, shops: [] });
    expect(first.priced.bundle.id).toBe("j-supps:abe-twice");
    expect(first.item).toMatchObject({ impliedCents: 2500 });
    expect(first.item?.unitCents).toBeCloseTo(666.67, 1);
    expect(ids("abe", found)).not.toContain("j-supps:gone");
  });

  it("puts a mixed bundle after one that is mostly the found item", () => {
    expect(ids("abe", found)).toEqual([
      "j-supps:abe-twice",
      "j-supps:dear",
      "j-supps:stack",
      "j-supps:unsure",
    ]);
  });

  it("finds a bundle by its title, and respects the shop filter", () => {
    expect(ids("stack", [])).toEqual(["j-supps:stack"]);
    expect(ids("abe", found, ["boost"])).toEqual([]);
  });
});

describe("relatedBundles", () => {
  it("finds the other bundles that share an item", () => {
    const stack = priced.find(({ bundle: { title } }) => title === "stack");
    const related = stack
      ? relatedBundles(priced, stack).map(({ bundle: { title } }) => title)
      : [];
    expect(related).toEqual(["abe-twice", "dear", "unsure", "gone"]);
  });
});

describe("contentsNote and packCount", () => {
  it("writes the contents on one line and counts every pack", () => {
    const lines = find("abe-twice")?.lines ?? [];
    expect(contentsNote(lines)).toBe("2 × ABE Preworkout 375g, Shaker");
    expect(packCount(lines)).toBe(3);
  });
});
