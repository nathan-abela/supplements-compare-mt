import { createFileRoute } from "@tanstack/react-router";

import { TextPage, TextSection } from "#/components/text-page";
import { Skeleton } from "#/components/ui/skeleton";
import { formatDate } from "#/lib/dates";
import { SHOPS } from "#/lib/shops";
import { loadCatalogue } from "#/load-catalogue";

const TITLE = "How prices are compared";

export const Route = createFileRoute("/about")({
  ssr: false,
  loader: () => loadCatalogue(),
  head: () => ({ meta: [{ title: `${TITLE} - Supplement Prices Malta` }] }),
  staleTime: Infinity,
  pendingMinMs: 0,
  component: AboutPage,
  pendingComponent: AboutPending,
});

/** Only the date waits for the catalogue, so the text is already in the prerendered page. */
function AboutPending(): React.ReactNode {
  return (
    <TextPage title={TITLE}>
      <AboutText />
    </TextPage>
  );
}

function AboutPage(): React.ReactNode {
  const catalogue = Route.useLoaderData();
  return (
    <TextPage title={TITLE} catalogue={catalogue}>
      <AboutText checkedAt={catalogue.checkedAt} />
    </TextPage>
  );
}

interface AboutTextProps {
  /** The day of the latest crawl, as an ISO date. Left out while the catalogue loads. */
  checkedAt?: string;
}

function AboutText({ checkedAt }: AboutTextProps): React.ReactNode {
  return (
    <>
      <TextSection title="Cost for an amount">
        <p>
          The cost is for whole packs, since a pack cannot be split. To reach 1kg with 300g packs
          you need four, so the cost is four packs and you end up with 1.2kg.
        </p>
        <p>
          The unit price is the pack price per 100g or 100ml, or per capsule, bar or drink. Costs
          exclude delivery.
        </p>
      </TextSection>

      <TextSection title="The same product at different shops">
        <p>
          Listings are matched on the brand, product name and pack size read from each shop's
          listing. Flavours count as one product, and each pack size is its own product. A listing
          with no recognised brand is not matched.
        </p>
        <p>
          Each shop is shown at its cheapest listing in stock. Shops with stock come first, cheapest
          at the top.
        </p>
      </TextSection>

      <TextSection title="Missing pack sizes">
        <p>
          When a listing states no pack size, the size can come from another listing of the same
          product. That happens only when every listing with a clear size agrees and the price is
          the same or close.
        </p>
      </TextSection>

      <TextSection title="Sales and bundles">
        <p>A sale tag shows the reduction from the shop's own "was" price.</p>
        <p>
          A bundle is set against buying the same items singly at the same shop, at the prices on
          the day of the check.
        </p>
      </TextSection>

      <TextSection title="When prices are checked">
        <p>A check is run by hand a few times a year, so a shop's price may have changed since.</p>
        <div className="flex items-center gap-1.5">
          Last check:
          {checkedAt ? <span>{formatDate(checkedAt)}</span> : <Skeleton className="h-4 w-20" />}
        </div>
      </TextSection>

      <TextSection title="Shops">
        <ul className="max-md:-my-2">
          {SHOPS.map(({ id, name, domain }) => (
            <li key={id}>
              <a
                href={`https://${domain}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
              >
                {name}
              </a>
            </li>
          ))}
        </ul>
        <p>This site is not affiliated with any of them.</p>
      </TextSection>
    </>
  );
}
