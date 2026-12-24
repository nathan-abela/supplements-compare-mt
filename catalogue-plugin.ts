import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite-plus";

import { packCatalogue } from "./src/lib/catalogue-file.ts";
import { buildCatalogue } from "./src/lib/catalogue.ts";
import type { ShopSnapshot } from "./src/lib/offer-schema.ts";

const MODULE_ID = "virtual:catalogue";
const RESOLVED_ID = `\0${MODULE_ID}`;
const SNAPSHOTS = join(import.meta.dirname, "data", "snapshots");

/**
 * Serves `virtual:catalogue`, every shop's snapshot built into one
 * `CatalogueFile`, so the browser does not fetch and group the raw offers.
 */
export function catalogue(): Plugin {
  return {
    name: "catalogue",
    resolveId: (id) => (id === MODULE_ID ? RESOLVED_ID : undefined),
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const paths = readdirSync(SNAPSHOTS)
        .filter((name) => name.endsWith(".json"))
        .sort()
        .map((name) => join(SNAPSHOTS, name));
      for (const path of paths) this.addWatchFile(path);
      const snapshots = paths.map((path) => JSON.parse(readFileSync(path, "utf8")) as ShopSnapshot);
      const json = JSON.stringify(packCatalogue(buildCatalogue(snapshots)));
      // Browsers parse a JSON string faster than the same data as an object literal.
      return `export default JSON.parse(${JSON.stringify(json)})`;
    },
  };
}
