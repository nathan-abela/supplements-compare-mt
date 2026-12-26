import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite-plus";

import { packCatalogue } from "./src/lib/catalogue/catalogue-file.ts";
import { buildCatalogue, buildFlavourPictures } from "./src/lib/catalogue/catalogue.ts";
import type { ShopSnapshot } from "./src/lib/model/offer-schema.ts";

/** What each virtual module holds, by module id. */
const MODULES = new Map<string, (snapshots: ShopSnapshot[]) => unknown>([
  ["virtual:catalogue", (snapshots) => packCatalogue(buildCatalogue(snapshots))],
  ["virtual:flavour-pictures", buildFlavourPictures],
]);
const RESOLVED_PREFIX = "\0";
const SNAPSHOTS = join(import.meta.dirname, "data", "snapshots");

/**
 * Serves `virtual:catalogue`, every shop's snapshot built into one
 * `CatalogueFile`, so the browser does not fetch and group the raw offers.
 * `virtual:flavour-pictures` is a file of its own, so only product pages load it.
 */
export function catalogue(): Plugin {
  return {
    name: "catalogue",
    resolveId: (id) => (MODULES.has(id) ? RESOLVED_PREFIX + id : undefined),
    load(id) {
      const build = id.startsWith(RESOLVED_PREFIX)
        ? MODULES.get(id.slice(RESOLVED_PREFIX.length))
        : undefined;
      if (!build) return undefined;
      const paths = readdirSync(SNAPSHOTS)
        .filter((name) => name.endsWith(".json"))
        .sort()
        .map((name) => join(SNAPSHOTS, name));
      for (const path of paths) this.addWatchFile(path);
      const snapshots = paths.map((path) => JSON.parse(readFileSync(path, "utf8")) as ShopSnapshot);
      const json = JSON.stringify(build(snapshots));
      // Browsers parse a JSON string faster than the same data as an object literal.
      return `export default JSON.parse(${JSON.stringify(json)})`;
    },
  };
}
