import { StartClient } from "@tanstack/react-start/client";
import { startTransition, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";

/** Starts React anyway when a browser never reports a paint. */
const LONGEST_WAIT_MS = 500;

/**
 * Done once the prerendered page is on screen. Without the wait, a fast
 * connection starts React first, which holds back the first paint. `404.html`,
 * which serves every product, holds no page to wait for.
 */
function firstPaint(): Promise<void> {
  if (document.visibilityState === "hidden" || !document.querySelector("main"))
    return Promise.resolve();
  return new Promise((resolve) => {
    new PerformanceObserver((list) => {
      if (list.getEntriesByName("first-contentful-paint").length > 0) resolve();
    }).observe({ type: "paint", buffered: true });
    setTimeout(resolve, LONGEST_WAIT_MS);
  });
}

void firstPaint().then(() =>
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <StartClient />
      </StrictMode>,
    );
  }),
);
