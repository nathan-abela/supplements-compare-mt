import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { Logo } from "#/components/logo";
import { PackPicture } from "#/components/pack-picture";
import { AboutLinks, DISCLAIMER } from "#/components/site-footer";
import { formatAmount } from "#/lib/amount";
import type { Catalogue } from "#/lib/catalogue";
import { formatDate } from "#/lib/dates";
import { formatEuro } from "#/lib/money";
import { shelfPicks, shopHomes } from "#/lib/shelf";
import type { ShelfPick } from "#/lib/shelf";
import { SHOPS } from "#/lib/shops";

const HEADING = "pb-1 type-meta font-semibold text-foreground";
const LINK =
  "flex h-7 items-center rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:h-11";
/** The widest a pack's picture is drawn, in CSS pixels. It sets which copy is asked for. */
const PACK_SIZE = 256;

/** A pack standing on the shelf, with its price tag on the shelf's edge. */
function ShelfPack({ pick }: { pick: ShelfPick }): React.ReactNode {
  const { product, category, family, amount, costCents } = pick;
  const target = formatAmount(amount, family, product.form);
  return (
    <li className="max-w-52 min-w-28 flex-1 md:min-w-44 vast:max-w-64">
      <Link
        to="/p/$key"
        params={{ key: product.key }}
        aria-label={`${category.label}: ${product.brand ?? ""} ${product.name}, ${formatEuro(costCents)} for ${target}`}
        className="group flex flex-col items-center outline-none"
      >
        <PackPicture
          product={product}
          size={PACK_SIZE}
          className="aspect-square h-auto! w-full! rounded-b-none ring-0 group-focus-visible:ring-2 group-focus-visible:ring-ring"
        />
        <span className="flex h-20 w-full flex-col items-center justify-center">
          <span className="mb-1 rounded-sm bg-on-shelf px-2 type-name font-bold text-shelf tabular-nums">
            {formatEuro(costCents)}
          </span>
          <span className="max-w-full truncate type-unit text-on-shelf">{category.label}</span>
          <span className="max-w-full truncate type-unit text-on-shelf/65">{target}</span>
        </span>
      </Link>
    </li>
  );
}

/**
 * The footer of a page that is read to its end: who is compared, the site's
 * own links, and a shelf with the lowest cost in each category. It spans the
 * column under the main area, so it goes in the shell's `footer`, not in the page.
 */
export function ShelfFooter({ catalogue }: { catalogue: Catalogue }): React.ReactNode {
  const picks = useMemo(() => shelfPicks(catalogue.products), [catalogue.products]);
  const homes = useMemo(() => shopHomes(catalogue.products), [catalogue.products]);
  return (
    <footer className="border-t bg-muted">
      <div className="px-4 pt-8 md:px-8">
        <div className="flex max-w-327 flex-wrap justify-between gap-x-16 gap-y-8 ultra:max-w-560">
          <div className="max-w-80">
            <p className="flex items-center gap-3 type-heading">
              <Logo className="size-7" />
              <span>
                Supplement Prices <span className="font-normal">Malta</span>
              </span>
            </p>
            <p className="pt-4">Prices checked {formatDate(catalogue.checkedAt)}</p>
            <p className="pt-2 type-meta text-muted-foreground">{DISCLAIMER}</p>
          </div>
          <div className="flex gap-x-16 max-md:w-full max-md:flex-col max-md:gap-y-6">
            <nav
              aria-labelledby="footer-shops"
              className="grid grid-cols-2 content-start gap-x-10 max-md:gap-x-4"
            >
              <h2 id="footer-shops" className={`${HEADING} col-span-2`}>
                Shops
              </h2>
              {SHOPS.map((shop) => (
                <a
                  key={shop.id}
                  href={homes[shop.id] ?? `https://${shop.domain}/`}
                  target="_blank"
                  rel="noreferrer"
                  className={LINK}
                >
                  {shop.name}
                </a>
              ))}
            </nav>
            <nav
              aria-labelledby="footer-about"
              className="max-md:grid max-md:grid-cols-2 max-md:gap-x-4"
            >
              <h2 id="footer-about" className={`${HEADING} max-md:col-span-2`}>
                About
              </h2>
              <AboutLinks className={LINK} />
            </nav>
          </div>
        </div>
      </div>
      {picks.length > 0 && (
        <section aria-labelledby="footer-shelf" className="pt-6">
          <h2 id="footer-shelf" className={`${HEADING} px-4 pb-3 md:px-8`}>
            Cheapest in each category
          </h2>
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-20 border-t-4 border-control-strong bg-shelf"
            />
            <ul className="relative flex justify-between gap-2 overflow-x-auto overscroll-x-contain pr-12 pl-4 [scrollbar-width:none] md:gap-3 md:pl-8">
              {picks.map((pick) => (
                <ShelfPack key={pick.category.id} pick={pick} />
              ))}
            </ul>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-20 w-12 bg-linear-to-r from-muted/0 to-muted"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 h-19 w-12 bg-linear-to-r from-shelf/0 to-shelf"
            />
          </div>
        </section>
      )}
    </footer>
  );
}
