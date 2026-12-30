import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const isRevisit = typeof window !== "undefined" && Boolean(window.history.state?.__TSR_key);
  let firstKey: string | undefined;
  const router = createTanStackRouter({
    routeTree,
    // The visitor can scroll the first page before the router runs, which would then move it back
    // to the top. A page the router already ran on returns to the position it saved.
    scrollRestoration: ({ location }) => {
      if (typeof window === "undefined" || isRevisit) return true;
      if (location.state.__TSR_key !== firstKey || window.scrollY === 0) return true;
      // The router saves only what it saw scroll.
      document.dispatchEvent(new Event("scroll"));
      return false;
    },
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });
  // Not when a page first renders, since the visitor may have gone on to another by then.
  if (typeof window !== "undefined") firstKey = router.history.location.state.__TSR_key;
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
  interface HistoryState {
    /** Set by links from the list, so a product or bundle page's back link returns to the list as it was. */
    fromList?: boolean;
    /** Set when a search starts on another page, so the list's search box takes the cursor. */
    focusSearch?: boolean;
    /** The visitor chose this category for the search in the URL, so the list stays in it. */
    isCategoryPicked?: boolean;
  }
}
