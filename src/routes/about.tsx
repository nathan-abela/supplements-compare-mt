import { createFileRoute } from "@tanstack/react-router";

import { TextLink, TextPage, TextSection } from "#/components/text-page";
import { Skeleton } from "#/components/ui/skeleton";
import { formatDate } from "#/lib/dates";
import { CONTACT_EMAIL, pageMeta } from "#/lib/site";
import { FONT_PRELOAD } from "#/font-preload";
import { loadCatalogue } from "#/load-catalogue";

const TITLE = "How prices are compared";

export const Route = createFileRoute("/about")({
  ssr: false,
  loader: () => loadCatalogue(),
  head: () => ({
    meta: pageMeta({
      title: TITLE,
      description:
        "How the cost for an amount is worked out and how listings are matched across shops.",
      path: "about/",
    }),
    links: [FONT_PRELOAD],
  }),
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

      <TextSection title="Matching across shops">
        <p>
          Listings are matched on the brand, product name and pack size read from each shop's
          listing. Flavours count as one product, and each pack size is its own product. A listing
          with no recognised brand is not matched.
        </p>
        <p>
          Each shop is shown at its cheapest listing in stock. A flavour it sells at another price
          is listed under it, and picking a flavour lists only the shops that say they sell it.
          Shops with stock come first, cheapest at the top.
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
        <p>
          A check is run by hand a few times a year, ex. around big sales, so a shop's price may
          have changed since.
        </p>
        <p>
          It opens a shop's public pages one at a time, with a pause after each, at about the pace
          of a person browsing. That keeps the load on the shop's site small.
        </p>
        <p>
          If a price or a product is wrong,{" "}
          <TextLink href={`mailto:${CONTACT_EMAIL}`}>send an email</TextLink> and it will be
          corrected.
        </p>
        <div>
          Last check:{" "}
          {checkedAt ? (
            formatDate(checkedAt)
          ) : (
            <Skeleton className="inline-block h-5 w-22.5 align-middle" />
          )}
        </div>
      </TextSection>
    </>
  );
}
