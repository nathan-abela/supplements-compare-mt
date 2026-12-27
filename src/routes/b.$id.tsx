import { IconChevronLeft } from "@tabler/icons-react";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useMemo } from "react";

import { BundleTable } from "#/components/bundles/bundle-table";
import { Receipt } from "#/components/bundles/receipt";
import { SavingPanel } from "#/components/bundles/saving-panel";
import { BUNDLES } from "#/components/category-nav";
import { ListSearchField } from "#/components/list-search-field";
import { SearchField } from "#/components/search-field";
import { Shell, useCategoryEntries } from "#/components/shell";
import { ShelfFooter } from "#/components/shelf-footer";
import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { useBackToList } from "#/hooks/use-back-to-list";
import { packCount, priceBundles, relatedBundles } from "#/lib/bundles/bundles";
import type { PricedBundle } from "#/lib/bundles/bundles";
import { shopById } from "#/lib/model/shops";
import { pageMeta } from "#/lib/site";
import { loadCatalogue } from "#/load-catalogue";

const RELATED_SHOWN = 6;

export const Route = createFileRoute("/b/$id")({
  ssr: false,
  loader: async ({ params }) => {
    const catalogue = await loadCatalogue();
    const title = catalogue.bundles.find((bundle) => bundle.id === params.id)?.title ?? null;
    return { catalogue, title };
  },
  head: ({ loaderData }) =>
    loaderData?.title ? { meta: pageMeta({ title: loaderData.title }) } : {},
  staleTime: Infinity,
  pendingMinMs: 0,
  component: BundlePage,
  pendingComponent: BundlePending,
});

const BACK =
  "-ml-1 inline-flex h-9 items-center gap-1 rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring touch:h-11";
const LAYOUT =
  "mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-x-10 gap-y-8 pinned:grid-cols-[minmax(0,1fr)_22.5rem]";
/** With related bundles to show, a wide screen gives them a column of their own. */
const WIDE = {
  layout:
    "ultra:grid-cols-[minmax(0,6fr)_minmax(0,5fr)_22.5rem] wide:grid-cols-[minmax(0,3fr)_minmax(0,4fr)_22.5rem]",
  column: "ultra:contents",
};

/**
 * Opened directly, the page starts from the empty `404.html`, so the first
 * draw has to be empty too. `ClientOnly` sees to that.
 */
function BundlePending(): React.ReactNode {
  const categories = useCategoryEntries();
  return (
    <ClientOnly>
      <Shell categories={categories} current={BUNDLES} search={<SearchField value="" />}>
        <div className="max-w-327 pt-2" aria-hidden="true">
          <Skeleton className="my-2.5 h-4 w-20 max-md:my-3.5" />
          <div className="mt-2 flex flex-col gap-2 py-0.5">
            <Skeleton className="h-6 w-96 max-w-full" />
            <Skeleton className="h-4 w-56" />
          </div>
          <div className={LAYOUT}>
            <Skeleton className="h-102 rounded-xl pinned:order-last" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-9" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
          </div>
        </div>
      </Shell>
    </ClientOnly>
  );
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function BundlePage(): React.ReactNode {
  const { catalogue } = Route.useLoaderData();
  const { id } = Route.useParams();
  const categories = useCategoryEntries(catalogue);
  const all = useMemo(() => priceBundles(catalogue), [catalogue]);
  const priced = all.find(({ bundle }) => bundle.id === id);

  return (
    <Shell
      categories={categories}
      current={BUNDLES}
      search={<ListSearchField />}
      footer={<ShelfFooter catalogue={catalogue} />}
    >
      {priced ? (
        <BundleView
          priced={priced}
          related={relatedBundles(all, priced).slice(0, RELATED_SHOWN)}
          checkedAt={catalogue.checkedAt}
        />
      ) : (
        <Empty className="max-w-190 py-16">
          <EmptyHeader>
            <EmptyTitle>
              <h1>Not in the last check</h1>
            </EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              className="touch:h-11 touch:px-4"
              nativeButton={false}
              render={<Link to="/b" />}
            >
              All bundles
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </Shell>
  );
}

interface BundleViewProps {
  priced: PricedBundle;
  /** Other bundles that share an item with this one. */
  related: PricedBundle[];
  /** The day of the latest crawl, as an ISO date. */
  checkedAt: string;
}

function BundleView({ priced, related, checkedAt }: BundleViewProps): React.ReactNode {
  const { bundle, lines } = priced;
  const { onClick } = useBackToList();
  const contents =
    lines.length > 0
      ? ` · ${plural(packCount(lines), "pack")} · ${plural(lines.length, "product")}`
      : "";

  const isWide = related.length > 0;

  return (
    <div className={cn("pt-2", !isWide && "max-w-327")}>
      <Link to="/b" className={BACK} onClick={onClick}>
        <IconChevronLeft className="size-4" />
        Bundles
      </Link>
      <div className="mt-2">
        <h1 className="type-title text-balance">{bundle.title}</h1>
        <p className="mt-0.5 text-muted-foreground">
          {shopById(bundle.shop).name}
          {contents}
        </p>
      </div>
      <div className={cn(LAYOUT, isWide && WIDE.layout)}>
        <div className="pinned:order-last">
          <SavingPanel priced={priced} checkedAt={checkedAt} />
        </div>
        <div className={cn("flex flex-col gap-10", isWide && WIDE.column)}>
          {lines.length > 0 ? (
            <Receipt priced={priced} />
          ) : (
            <p className="text-muted-foreground">Contents not entered yet.</p>
          )}
          {related.length > 0 && (
            <section>
              <h2 className="pb-2 type-name font-bold">Other bundles with these products</h2>
              <BundleTable bundles={related} compact />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
