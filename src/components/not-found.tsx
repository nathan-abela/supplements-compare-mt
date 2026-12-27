import { ClientOnly, Link } from "@tanstack/react-router";

import { ALL_CATEGORIES } from "#/lib/search/list-search";

/** Shown from the empty `404.html`, so the first draw is empty as well, see `ClientOnly`. */
export function NotFound(): React.ReactNode {
  return (
    <ClientOnly>
      <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-8">
        <h1 className="type-heading">Page not found</h1>
        <Link
          to="/"
          search={{ cat: ALL_CATEGORIES }}
          className="inline-flex h-11 items-center underline underline-offset-4"
        >
          All prices
        </Link>
      </main>
    </ClientOnly>
  );
}
