import { describe, expect, it } from "vite-plus/test";

import { isOnImageNetwork, largestSide, thumbnailUrl } from "./images.ts";

describe("thumbnailUrl", () => {
  it("asks a platform's image network for twice the shown size", () => {
    expect(thumbnailUrl("https://cdn.shopify.com/s/files/1/1/files/1151.jpg?v=17", 48)).toBe(
      "https://cdn.shopify.com/s/files/1/1/files/1151.jpg?v=17&width=96",
    );
    expect(
      thumbnailUrl(
        "https://static.wixstatic.com/media/a~mv2.png/v1/fit/w_500,h_500,q_90/file.png",
        84,
      ),
    ).toBe("https://static.wixstatic.com/media/a~mv2.png/v1/fit/w_168,h_168,q_90/file.png");
  });

  it("loads a shop's own small picture whether or not its name has a size", () => {
    const resized = "https://maltaelitesupps.com/wp-content/uploads/2024/11/ala-300x300.webp";
    const small = "https://supplementsmalta.com/wp-content/uploads/2022/01/IMG_7216.jpeg";
    expect(thumbnailUrl(resized, 48)).toBe(resized);
    expect(thumbnailUrl(small, 48)).toBe(small);
    expect(largestSide(small, 480)).toBe(300);
  });

  it("knows the small copies of every shop that agreed", () => {
    const copies = [
      "https://supplementsmalta.com/wp-content/uploads/2022/01/whey-300x300.webp",
      "https://www.maltanutrition.com/image/cache/catalog/products/whey-228x228.jpg",
    ];
    for (const copy of copies) expect(thumbnailUrl(copy, 48)).toBe(copy);
    expect(largestSide(copies[1], 480)).toBe(228);
  });

  it("asks a shop for its larger copy only when the small one is not enough", () => {
    const folder = "https://maltaelitesupps.com/wp-content/uploads/2024/11";
    const copy = `${folder}/ala-300x300.webp#600x750`;
    expect(thumbnailUrl(copy, 48)).toBe(`${folder}/ala-300x300.webp`);
    expect(thumbnailUrl(copy, 560)).toBe(`${folder}/ala-600x750.webp`);
    expect(thumbnailUrl(`${folder}/ala-300x300.webp#500`, 560)).toBe(`${folder}/ala.webp`);
  });

  it("loads nothing from a server it does not know", () => {
    expect(thumbnailUrl("https://example.com/uploads/ala-300x300.webp", 48)).toBeNull();
    expect(thumbnailUrl(null, 48)).toBeNull();
  });
});

describe("isOnImageNetwork", () => {
  it("tells a platform's network from a shop's own server", () => {
    expect(isOnImageNetwork("https://cdn.shopify.com/s/files/1/1/files/1151.jpg")).toBe(true);
    expect(isOnImageNetwork("https://maltaelitesupps.com/uploads/ala-300x300.webp")).toBe(false);
    expect(isOnImageNetwork(null)).toBe(false);
  });
});

describe("largestSide", () => {
  it("gives an image network's picture the side that is wanted", () => {
    expect(largestSide("https://cdn.shopify.com/s/files/1/1/files/1151.jpg", 560)).toBe(560);
  });

  it("stops a shop's own copy at the pixels it has", () => {
    const small = "https://maltaelitesupps.com/wp-content/uploads/2024/11/ala-300x300.webp";
    expect(largestSide(small, 560)).toBe(300);
  });

  it("reaches the side of a shop's larger copy", () => {
    const small = "https://maltaelitesupps.com/wp-content/uploads/2024/11/ala-300x300.webp";
    expect(largestSide(`${small}#600x600`, 560)).toBe(560);
    expect(largestSide(`${small}#500`, 560)).toBe(500);
  });

  it("has no side for a picture that is not loaded", () => {
    expect(largestSide("https://example.com/uploads/ala-300x300.webp", 560)).toBeNull();
  });
});
