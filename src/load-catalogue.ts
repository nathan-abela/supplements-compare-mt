import type { Catalogue } from "#/lib/catalogue/catalogue";
import { unpackCatalogue } from "#/lib/catalogue/catalogue-file";

let catalogue: Promise<Catalogue> | undefined;

/** Every shop's snapshot as one catalogue, built with the site. Fetched once per visit. */
export function loadCatalogue(): Promise<Catalogue> {
  catalogue ??= import("virtual:catalogue").then((module) => unpackCatalogue(module.default));
  return catalogue;
}
