import fontUrl from "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url";

/**
 * Loads the font along with the stylesheet that asks for it, so the text does
 * not change shape once it arrives. Only for pages with text in their HTML:
 * on `404.html`, which serves products, it would hold up the scripts instead.
 */
export const FONT_PRELOAD = {
  rel: "preload",
  as: "font",
  type: "font/woff2",
  crossOrigin: "anonymous",
  href: fontUrl,
} as const;
