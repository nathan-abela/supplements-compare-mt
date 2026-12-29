import { useEffect, useState } from "react";

/**
 * What a visitor turned to while the list still loaded. The loading page and
 * the loaded list are separate components, so an open drawer or the cursor in
 * the search box would be lost between them. An amount or a sort needs no
 * handoff, since it goes to the URL.
 */
type LoadingHandoff = "filters" | "search" | null;

/** Not in the route file: its loading and loaded parts are built into separate files, each with its own copy. */
let handoff: LoadingHandoff = null;

export function setLoadingHandoff(next: LoadingHandoff): void {
  handoff = next;
}

/** For the loaded list: what was handed over when it was first drawn. Reading it clears it. */
export function useLoadingHandoff(): LoadingHandoff {
  const [initial] = useState(() => handoff);
  useEffect(() => setLoadingHandoff(null), []);
  return initial;
}

/** For the loading page: clears the handoff when the visitor leaves for another page, where nothing reads it. */
export function useClearHandoffOnLeave(): void {
  useEffect(() => {
    const { pathname } = window.location;
    // Not on every unmount, which StrictMode fakes.
    return () => {
      if (window.location.pathname !== pathname) setLoadingHandoff(null);
    };
  }, []);
}
