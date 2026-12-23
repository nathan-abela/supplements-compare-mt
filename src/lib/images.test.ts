import { describe, expect, it } from "vite-plus/test";

import { isOnImageNetwork, thumbnailUrl } from "./images.ts";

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

  it("asks a shop's own server only for the small copy it made", () => {
    const small = "https://maltaelitesupps.com/wp-content/uploads/2024/11/ala-300x300.webp";
    expect(thumbnailUrl(small, 48)).toBe(small);
    expect(
      thumbnailUrl("https://maltaelitesupps.com/wp-content/uploads/2024/11/ala.webp", 48),
    ).toBeNull();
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
