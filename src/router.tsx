import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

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
  }
}
