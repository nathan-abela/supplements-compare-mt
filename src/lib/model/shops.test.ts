import { describe, expect, it } from "vite-plus/test";

import { listingKey, shopByUrl } from "./shops.ts";

describe("shopByUrl", () => {
  it("knows a shop with or without the protocol and www", () => {
    expect(shopByUrl("https://www.boost.com.mt/products/whey")?.id).toBe("boost");
    expect(shopByUrl("boost.com.mt/products/whey")?.id).toBe("boost");
  });

  it("is null for other sites and for words", () => {
    expect(shopByUrl("https://notboost.com.mt/products/whey")).toBeNull();
    expect(shopByUrl("critical whey")).toBeNull();
    expect(shopByUrl("")).toBeNull();
  });
});

describe("listingKey", () => {
  it("ignores the protocol, www, a trailing slash, the query and the fragment", () => {
    const key = "maltaelitesupps.com/product/whey";
    expect(listingKey("https://maltaelitesupps.com/product/whey/")).toBe(key);
    expect(listingKey("http://www.maltaelitesupps.com/product/whey?size=2kg#reviews")).toBe(key);
    expect(listingKey("maltaelitesupps.com/product/whey")).toBe(key);
  });

  it("drops the collection from a Shopify link only", () => {
    expect(listingKey("https://boost.com.mt/collections/protein/products/whey")).toBe(
      "boost.com.mt/products/whey",
    );
    expect(listingKey("https://jsuppsmalta.com/collections/protein/products/whey")).toBe(
      "jsuppsmalta.com/collections/protein/products/whey",
    );
  });

  it("reads a handle the same with its symbols written out or encoded", () => {
    const encoded = "https://boost.com.mt/products/keto%c2%ae-100mg";
    expect(listingKey("https://boost.com.mt/products/keto®-100mg")).toBe(listingKey(encoded));
  });

  it("is null for a page of another site", () => {
    expect(listingKey("https://example.com/products/whey")).toBeNull();
  });
});
