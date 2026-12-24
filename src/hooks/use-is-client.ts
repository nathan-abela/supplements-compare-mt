import { useSyncExternalStore } from "react";

function subscribe(): () => void {
  return () => {};
}

/**
 * False in the prerendered HTML and while it hydrates, true from then on. For
 * what only the browser knows, ex. the query string, which a static host does
 * not see.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
