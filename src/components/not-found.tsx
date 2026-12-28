import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

/* Loaded when an address leads nowhere, so no other page carries the drawing. */
const NotFoundPage = lazy(async () => ({
  default: (await import("./not-found/not-found-page")).NotFoundPage,
}));
const RestDay = lazy(async () => ({ default: (await import("./not-found/rest-day")).RestDay }));

/** Shown from the empty `404.html`, so the first draw is empty as well, see `ClientOnly`. */
export function NotFound(): React.ReactNode {
  return (
    <ClientOnly>
      <Suspense>
        <NotFoundPage />
      </Suspense>
    </ClientOnly>
  );
}

/** The same message for a page that already stands in its shell, ex. a product no shop lists any more. */
export function NotFoundInShell(): React.ReactNode {
  return (
    <Suspense>
      <RestDay />
    </Suspense>
  );
}
