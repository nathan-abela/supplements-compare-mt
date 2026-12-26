import type { FlavourPicturesByProduct } from "#/lib/catalogue/catalogue";

let pictures: Promise<FlavourPicturesByProduct> | undefined;

/**
 * Every product's flavour pictures. Fetched once per visit, and only when a
 * product page asks. Never rejects: a page works without them, so a failed
 * load gives none and the next page tries again.
 */
export function loadFlavourPictures(): Promise<FlavourPicturesByProduct> {
  pictures ??= import("virtual:flavour-pictures")
    .then((module) => module.default)
    .catch(() => {
      pictures = undefined;
      return {};
    });
  return pictures;
}
