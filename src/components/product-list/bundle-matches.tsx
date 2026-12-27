import { useState } from "react";

import { BundleTable } from "#/components/bundles/bundle-table";
import { useMediaQuery } from "#/hooks/use-media-query";
import type { BundleMatch } from "#/lib/bundles/bundles";

/** How many bundles show before "Show all". One on a phone, so the products stay on the first screen. */
const BUNDLES_SHOWN = { phone: 1, desktop: 3 };

interface BundleMatchesProps {
  /** In the order to show them. */
  matches: BundleMatch[];
}

/** The bundles that hold the listed products, above those products. */
export function BundleMatches({ matches }: BundleMatchesProps): React.ReactNode {
  const [showsAll, setShowsAll] = useState(false);
  const isUltra = useMediaQuery("(min-width: 150rem)");
  const isPhone = useMediaQuery("(max-width: 47.99rem)");
  const limit = isPhone ? BUNDLES_SHOWN.phone : BUNDLES_SHOWN.desktop;
  const shown = showsAll ? matches : matches.slice(0, limit);

  return (
    <section className="mb-8 max-md:pt-3">
      <h2 className="pb-1 type-name font-bold">
        {matches.length} {matches.length === 1 ? "bundle" : "bundles"}
      </h2>
      <BundleTable
        bundles={shown.map(({ priced }) => priced)}
        compact={!isUltra}
        matched={new Map(shown.map(({ priced, item }) => [priced.bundle.id, item]))}
      />
      {matches.length > limit && (
        <button
          type="button"
          className="mt-1 h-8 rounded-sm font-medium text-link outline-none select-none focus-visible:ring-2 focus-visible:ring-ring touch:h-11"
          onClick={() => setShowsAll(!showsAll)}
        >
          {showsAll ? "Show fewer" : `Show all ${matches.length}`}
        </button>
      )}
    </section>
  );
}
