import { buildCatalogue } from "#/lib/catalogue";
import type { Catalogue } from "#/lib/catalogue";
import type { ShopSnapshot } from "#/lib/offer-schema";

const SNAPSHOTS = import.meta.glob<ShopSnapshot>("../data/snapshots/*.json", { import: "default" });

let catalogue: Promise<Catalogue> | undefined;

/** Every shop's snapshot as one catalogue. Fetched and built once per visit. */
export function loadCatalogue(): Promise<Catalogue> {
  catalogue ??= Promise.all(Object.values(SNAPSHOTS).map((load) => load())).then(buildCatalogue);
  return catalogue;
}
