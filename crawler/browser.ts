import { chromium } from "playwright-core";

/** The only way the crawler talks to a shop. Every request goes through its pacing. */
export interface PacedBrowser {
  /**
   * Loads the address and returns the response body. Throws when the shop keeps refusing.
   *
   * @param progress How far the crawl is, ex. "104/322", printed before the address.
   */
  getText(url: string, progress?: string): Promise<string>;
  /** Like `getText`, for an address that answers with JSON. */
  getJson(url: string): Promise<unknown>;
  close(): Promise<void>;
}

/** How gently the crawler behaves. The defaults are the ones agreed for every shop. */
export interface PacingOptions {
  /** Shortest wait between two requests to the same host. */
  minDelayMs: number;
  /** Longest wait. The actual wait is picked at random between the two. */
  maxDelayMs: number;
  /** False shows the Chrome window, which is what the stricter shops accept. */
  headless: boolean;
}

const DEFAULT_PACING: PacingOptions = { minDelayMs: 8000, maxDelayMs: 10_000, headless: false };
const MAX_ATTEMPTS = 3;
/** Wait after a "busy" answer when the shop does not say how long. */
const BACKOFF_MS = 60_000;
/** Too Many Requests and Service Unavailable: back off and try again. */
const BUSY_STATUSES = new Set([429, 503]);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function retryAfterMs(header: string | undefined): number {
  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : BACKOFF_MS;
}

/**
 * A real Chrome window that never asks the same host twice within the pacing
 * delay, and waits when a shop answers that it is busy.
 */
export async function openPacedBrowser(
  options: Partial<PacingOptions> = {},
): Promise<PacedBrowser> {
  const pacing = { ...DEFAULT_PACING, ...options };
  const browser = await chromium.launch({ channel: "chrome", headless: pacing.headless });
  const page = await browser.newPage();
  const nextAllowedAt = new Map<string, number>();

  async function waitForTurn(host: string): Promise<void> {
    const waitMs = (nextAllowedAt.get(host) ?? 0) - Date.now();
    if (waitMs > 0) await sleep(waitMs);
  }

  function bookNextTurn(host: string, extraMs = 0): void {
    const delay = pacing.minDelayMs + Math.random() * (pacing.maxDelayMs - pacing.minDelayMs);
    nextAllowedAt.set(host, Date.now() + delay + extraMs);
  }

  async function getText(url: string, progress?: string): Promise<string> {
    const host = new URL(url).hostname;
    const label = progress ? `[${progress}] ` : "";
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await waitForTurn(host);
      const response = await page.goto(url, { waitUntil: "domcontentloaded" });
      const status = response?.status() ?? 0;
      if (response && status >= 200 && status < 300) {
        const body = await response.text();
        bookNextTurn(host);
        console.log(`${label}${status} ${url} (${body.length} chars)`);
        return body;
      }
      const isBusy = BUSY_STATUSES.has(status);
      console.warn(`${label}${status} ${url} (attempt ${attempt} of ${MAX_ATTEMPTS})`);
      bookNextTurn(host, isBusy ? retryAfterMs(response?.headers()["retry-after"]) : 0);
      if (!isBusy) break;
    }
    throw new Error(`Gave up on ${url}`);
  }

  return {
    getText,
    getJson: async (url) => JSON.parse(await getText(url)) as unknown,
    close: () => browser.close(),
  };
}
