import { IconChevronLeft } from "@tabler/icons-react";
import { ClientOnly, createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { BundleTable } from "#/components/bundles/bundle-table";
import { ListSearchField } from "#/components/list-search-field";
import { ProductSummary } from "#/components/product-page/product-summary";
import { ShopsTable } from "#/components/product-page/shops-table";
import { SizesTable } from "#/components/product-page/sizes-table";
import { SearchField } from "#/components/search-field";
import { ALL_LABEL, Shell, useCategoryEntries } from "#/components/shell";
import { ShelfFooter } from "#/components/shelf-footer";
import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "#/components/ui/empty";
import { Skeleton } from "#/components/ui/skeleton";
import { useBackToList } from "#/hooks/use-back-to-list";
import { useMediaQuery } from "#/hooks/use-media-query";
import { presetsFrom, presetsIn } from "#/lib/products/amount";
import { bundlesWith, priceBundles } from "#/lib/bundles/bundles";
import { CATEGORIES } from "#/lib/model/categories";
import type { Catalogue, Product } from "#/lib/catalogue/catalogue";
import { formatDate } from "#/lib/dates";
import {
  ALL_CATEGORIES,
  amountValue,
  ProductSearchSchema,
  resolveAmount,
} from "#/lib/search/list-search";
import {
  flavourBySlug,
  flavourOptions,
  inFlavours,
  unstatedShops,
} from "#/lib/products/flavour-prices";
import { sizeLabel } from "#/lib/products/product-list";
import type { ProductSearch } from "#/lib/search/list-search";
import { cheaperSize, firstSeen, shopRows, sizeRows, sizesOf } from "#/lib/products/product-page";
import { pageMeta } from "#/lib/site";
import { slugify } from "#/lib/slug";
import { loadCatalogue } from "#/load-catalogue";
import { loadFlavourPictures } from "#/load-flavour-pictures";
import { loadHistory } from "#/load-history";

export const Route = createFileRoute("/p/$key")({
  ssr: false,
  validateSearch: ProductSearchSchema,
  loader: async ({ params }) => {
    const [catalogue, flavourPictures] = await Promise.all([
      loadCatalogue(),
      loadFlavourPictures(),
    ]);
    const product = catalogue.products.find((candidate) => candidate.key === params.key) ?? null;
    const histories = await Promise.all(
      (product?.shops ?? []).map(
        async ({ shop, id }) => (await loadHistory(shop)).offers[id] ?? [],
      ),
    );
    return {
      catalogue,
      product,
      pictures: flavourPictures[params.key] ?? null,
      firstSeenAt: firstSeen(histories),
    };
  },
  head: ({ loaderData }) => {
    const product = loaderData?.product;
    if (!product) return {};
    const title = [product.brand, product.name, sizeLabel(product)].filter(Boolean).join(" ");
    return { meta: pageMeta({ title }) };
  },
  staleTime: Infinity,
  pendingMinMs: 0,
  component: ProductPage,
  pendingComponent: ProductPending,
});

/**
 * Opened directly, the page starts from the empty `404.html`, so the first
 * draw has to be empty too. `ClientOnly` sees to that.
 */
function ProductPending(): React.ReactNode {
  const categories = useCategoryEntries();
  return (
    <ClientOnly>
      <Shell categories={categories} current={null} search={<SearchField value="" />}>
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
    </ClientOnly>
  );
}

function ProductPage(): React.ReactNode {
  const { catalogue, product, pictures, firstSeenAt } = Route.useLoaderData();
  const search = <ListSearchField />;
  const categories = useCategoryEntries(catalogue);

  if (!product) {
    return (
      <Shell categories={categories} current={ALL_CATEGORIES} search={search}>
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
              render={<Link to="/" search={{ cat: ALL_CATEGORIES }} />}
            >
              All prices
            </Button>
          </EmptyContent>
        </Empty>
      </Shell>
    );
  }
  return (
    <Shell
      categories={categories}
      current={product.category ?? ALL_CATEGORIES}
      search={search}
      footer={<ShelfFooter catalogue={catalogue} />}
    >
      <ProductView
        catalogue={catalogue}
        product={product}
        pictures={pictures}
        firstSeenAt={firstSeenAt}
      />
    </Shell>
  );
}

/** Back to the list as it was when the visit began there, else to the product's category. */
function BackLink({ product }: { product: Product }): React.ReactNode {
  const { fromList, onClick } = useBackToList();
  const category = CATEGORIES.find(({ id }) => id === product.category);
  return (
    <Link
      to="/"
      search={{ cat: category?.id ?? ALL_CATEGORIES }}
      className="-ml-1 inline-flex h-9 items-center gap-1 rounded-sm font-medium text-link outline-none focus-visible:ring-2 focus-visible:ring-ring touch:h-11"
      onClick={onClick}
    >
      <IconChevronLeft className="size-4" />
      {fromList ? "Back to list" : (category?.label ?? ALL_LABEL)}
    </Link>
  );
}

interface ProductViewProps {
  catalogue: Catalogue;
  product: Product;
  /** A picture per flavour. Null when the product has none. */
  pictures: Record<string, string> | null;
  /** The day the product was first seen at any shop, as an ISO date. */
  firstSeenAt: string | null;
}

function ProductView({
  catalogue,
  product,
  pictures,
  firstSeenAt,
}: ProductViewProps): React.ReactNode {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { packSize } = product;
  const family = packSize?.family ?? null;
  const presets = useMemo(() => {
    if (!packSize) return [];
    const smallest = sizesOf(catalogue.products, product)[0]?.packSize ?? packSize;
    return presetsFrom(presetsIn(packSize.family, product.category), smallest.amount);
  }, [catalogue.products, product, packSize]);
  const amount = family ? resolveAmount(search.amount, family, presets) : 0;
  const flavour = flavourBySlug(product, search.flavour);
  const flavours = useMemo(() => flavourOptions(product), [product]);
  const priced = useMemo(
    () => (flavour ? inFlavours(product, [flavour]) : product),
    [product, flavour],
  );
  const shops = useMemo(() => shopRows(priced, amount), [priced, amount]);
  const unstated = useMemo(
    () => (flavour ? shopRows({ ...product, shops: unstatedShops(product, flavour) }, amount) : []),
    [product, flavour, amount],
  );
  const sizes = useMemo(
    () => sizeRows(catalogue.products, product, amount, flavour),
    [catalogue.products, product, amount, flavour],
  );
  const bundles = useMemo(() => {
    const keys = sizesOf(catalogue.products, product).map(({ key }) => key);
    return bundlesWith(priceBundles(catalogue), new Set([product.key, ...keys]));
  }, [catalogue, product]);
  const isWide = useMediaQuery("(min-width: 137.5rem)");
  const update = (changes: Partial<ProductSearch>): void => {
    void navigate({
      search: (previous) => ({ ...previous, ...changes }),
      state: true,
      replace: true,
    });
  };

  return (
    <div className="max-w-190 pt-2 min-[1400px]:max-w-none">
      <BackLink product={product} />
      <div className="mt-2 grid gap-x-14 gap-y-10 min-[1400px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ultra:grid-cols-2 wide:grid-cols-[minmax(0,10fr)_minmax(0,11fr)_minmax(0,11fr)]">
        <ProductSummary
          key={product.key}
          product={priced}
          flavours={flavours}
          pictures={pictures}
          best={shops[0]}
          cheaper={cheaperSize(sizes, product.key)}
          presets={presets}
          amount={amount}
          onAmount={(next) => update({ amount: amountValue(next, family) })}
          onFlavour={(next) => update({ flavour: next === null ? undefined : slugify(next) })}
        />
        <div className="flex flex-col gap-10 wide:contents">
          <ShopsTable
            product={product}
            rows={shops}
            unstated={unstated}
            flavour={flavour}
            amount={amount}
            checkedAt={catalogue.checkedAt}
          />
          <div className="flex flex-col gap-10">
            {family && sizes.length > 1 && (
              <SizesTable
                rows={sizes}
                currentKey={product.key}
                family={family}
                amount={amount}
                flavour={flavour}
              />
            )}
            {firstSeenAt && (
              <section>
                <h2 className="pb-1 type-name font-bold">Price history</h2>
                <p className="text-muted-foreground">First checked {formatDate(firstSeenAt)}</p>
              </section>
            )}
          </div>
          {bundles.length > 0 && (
            <section className="wide:col-span-full">
              <h2 className="pb-2 type-name font-bold">
                In {bundles.length} {bundles.length === 1 ? "bundle" : "bundles"}
              </h2>
              <BundleTable bundles={bundles} compact={!isWide} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
