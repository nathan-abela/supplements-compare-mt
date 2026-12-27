export const SITE_NAME = "Supplement Prices Malta";
export const SITE_DESCRIPTION = "Compare gym supplement prices across Maltese online shops.";
export const CONTACT_EMAIL = "nathanabela7+supplements@gmail.com";

/** Share previews need full addresses, and a prerendered page does not know its own host. */
const ORIGIN = "https://nathan-abela.github.io";

/** The picture shown when a link is shared, in `public`. `brand/og-image.ts` draws it at this size. */
export const OG_IMAGE = {
  file: "og.png",
  width: 1200,
  height: 630,
  alt: "A list of protein tubs and pouches with the price of 1kg of each, cheapest first",
};

/** The full address of a page or a file in `public`, ex. `about/`. */
export function absoluteUrl(path: string): string {
  return `${ORIGIN}${import.meta.env.BASE_URL}${path}`;
}

type MetaTag = React.JSX.IntrinsicElements["meta"] | { title: string };

/** Share tags that are the same on every page. */
export function siteMeta(): MetaTag[] {
  const image = absoluteUrl(OG_IMAGE.file);
  return [
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:type", content: "website" },
    { property: "og:image", content: image },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: String(OG_IMAGE.width) },
    { property: "og:image:height", content: String(OG_IMAGE.height) },
    { property: "og:image:alt", content: OG_IMAGE.alt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: OG_IMAGE.alt },
  ];
}

interface PageMeta {
  /** Left out on the front page, which goes by the site's name alone. */
  title?: string;
  description?: string;
  /** The page's address under the site's base, ex. `about/`. */
  path?: string;
}

/** A page's title, description and share tags. What is left out falls back to the root route's. */
export function pageMeta({ title, description, path }: PageMeta): MetaTag[] {
  const fullTitle = title ? `${title} - ${SITE_NAME}` : SITE_NAME;
  return [
    { title: fullTitle },
    { property: "og:title", content: title ?? SITE_NAME },
    ...(description
      ? [
          { name: "description", content: description },
          { property: "og:description", content: description },
        ]
      : []),
    ...(path === undefined ? [] : [{ property: "og:url", content: absoluteUrl(path) }]),
  ];
}
