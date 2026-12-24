import { IconChevronLeft } from "@tabler/icons-react";
import { createFileRoute, Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useMemo } from "react";

import { ProductSummary } from "#/components/product-page/product-summary";
import { ShopsTable } from "#/components/product-page/shops-table";
import { SizesTable } from "#/components/product-page/sizes-table";
import { SearchField } from "#/components/search-field";
import { ALL_LABEL, categoryEntries, Shell } from "#/components/shell";
import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { CATEGORIES } from "#/lib/categories";
import type { Catalogue, Product } from "#/lib/catalogue";
import { formatDate } from "#/lib/dates";
import { ALL_CATEGORIES, amountValue, ProductSearchSchema, resolveAmount } from "#/lib/list-search";
import { sizeLabel } from "#/lib/product-list";
import { cheaperSize, firstSeen, shopRows, sizeRows } from "#/lib/product-page";
import { loadCatalogue } from "#/load-catalogue";
import { loadHistory } from "#/load-history";

const SITE = "Supplement Prices Malta";

export const Route = createFileRoute("/p/$key")({
  ssr: false,
  validateSearch: ProductSearchSchema,
  loader: async ({ params }) => {
    const catalogue = await loadCatalogue();
    const product = catalogue.products.find((candidate) => candidate.key === params.key) ?? null;
    const histories = await Promise.all(
      (product?.shops ?? []).map(
        async ({ shop, id }) => (await loadHistory(shop)).offers[id] ?? [],
      ),
    );
    return { catalogue, product, firstSeenAt: firstSeen(histories) };
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product;
    if (!product) return {};
    const name = [product.brand, product.name, sizeLabel(product)].filter(Boolean).join(" ");
    return { meta: [{ title: `${name} - ${SITE}` }] };
  },
  staleTime: Infinity,
  pendingMinMs: 0,
  component: ProductPage,
  pendingComponent: ProductPending,
});

/** A search that starts here carries on in the list, across every category. */
function ListSearchField(): React.ReactNode {
  const router = useRouter();
  return (
    <SearchField
      value=""
      onChange={(text) => {
        if (!text.trim()) return;
        void router.navigate({
          to: "/",
          search: { cat: ALL_CATEGORIES, q: text.trim() },
          state: { focusSearch: true },
        });
      }}
    />
  );
}

function ProductPending(): React.ReactNode {
  return (
    <Shell
      categories={categoryEntries()}
      current={ALL_CATEGORIES}
      search={<SearchField value="" />}
    >
      <div className="max-w-190 pt-2" aria-hidden="true">
        <Skeleton className="my-2.5 h-4 w-20 max-md:my-3.5" />
        <div className="mt-2 flex gap-7 max-md:flex-col max-md:gap-5">
          <Skeleton className="size-50 shrink-0 rounded-xl max-md:self-center" />
          <div className="flex flex-1 flex-col items-start gap-4">
            <div className="flex flex-col gap-1.5 py-0.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-6 w-64 max-w-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-9 w-64 max-md:h-12 max-md:w-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-12 w-72 max-w-full" />
              <Skeleton className="h-5 w-48" />
            </div>
            <Skeleton className="h-11 w-48 max-md:h-12 max-md:w-full" />
          </div>
        </div>
      </div>
    </Shell>
  );
}

function ProductPage(): React.ReactNode {
  const { catalogue, product, firstSeenAt } = Route.useLoaderData();
  const search = <ListSearchField />;
  const categories = useMemo(() => categoryEntries(catalogue.products), [catalogue.products]);

  if (!product) {
    return (
      <Shell categories={categories} current={ALL_CATEGORIES} search={search}>
        <Empty className="max-w-190 py-16">
          <EmptyHeader>
            <EmptyTitle>Not in the last check</EmptyTitle>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" nativeButton={false} render={<Link to="/" />}>
              All prices
            </Button>
          </EmptyContent>
        </Empty>
      </Shell>
    );
  }
  return (
    <Shell categories={categories} current={product.category ?? ALL_CATEGORIES} search={search}>
      <ProductView catalogue={catalogue} product={product} firstSeenAt={firstSeenAt} />
    </Shell>
  );
}

/** Back to the product's category. Returns to the list as it was when the visit began there. */
function BackLink({ product }: { product: Product }): React.ReactNode {
  const router = useRouter();
  const fromList = useRouterState({ select: (state) => state.location.state.fromList });
  const category = CATEGORIES.find(({ id }) => id === product.category);
  return (
    <Link
      to="/"
      search={{ cat: category?.id ?? ALL_CATEGORIES }}
      className="-ml-1 inline-flex h-9 items-center gap-1 rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring max-md:h-11"
      onClick={(event) => {
        if (!fromList) return;
        event.preventDefault();
        router.history.back();
      }}
    >
      <IconChevronLeft className="size-4" />
      {category?.label ?? ALL_LABEL}
    </Link>
  );
}

interface ProductViewProps {
  catalogue: Catalogue;
  product: Product;
  /** The day the product was first seen at any shop, as an ISO date. */
  firstSeenAt: string | null;
}

function ProductView({ catalogue, product, firstSeenAt }: ProductViewProps): React.ReactNode {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const family = product.packSize?.family ?? null;
  const amount = family ? resolveAmount(search.amount, family) : 0;
  const shops = useMemo(() => shopRows(product, amount), [product, amount]);
  const sizes = useMemo(
    () => sizeRows(catalogue.products, product, amount),
    [catalogue.products, product, amount],
  );

  return (
    <div className="max-w-190 pt-2 min-[1500px]:max-w-327 ultra:max-w-560">
      <BackLink product={product} />
      <div className="mt-2 grid gap-x-14 gap-y-10 min-[1500px]:grid-cols-[minmax(0,11fr)_minmax(0,13fr)] ultra:grid-cols-[minmax(0,10fr)_minmax(0,11fr)_minmax(0,11fr)]">
        <ProductSummary
          product={product}
          best={shops[0]}
          cheaper={cheaperSize(sizes, product.key)}
          amount={amount}
          onAmount={(next) =>
            void navigate({
              search: { amount: amountValue(next, family) },
              state: true,
              replace: true,
            })
          }
        />
        <div className="flex flex-col gap-10 ultra:contents">
          <ShopsTable
            product={product}
            rows={shops}
            amount={amount}
            checkedAt={catalogue.checkedAt}
          />
          <div className="flex flex-col gap-10">
            {family && sizes.length > 1 && (
              <SizesTable rows={sizes} currentKey={product.key} family={family} amount={amount} />
            )}
            {firstSeenAt && (
              <section>
                <h2 className="pb-1 type-name font-bold">Price history</h2>
                <p className="text-muted-foreground">First checked {formatDate(firstSeenAt)}</p>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
