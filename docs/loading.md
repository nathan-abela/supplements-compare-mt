# How the front page loads

The **catalogue** is one file with every product, price and bundle of every shop. Listing, searching, filtering and sorting all happen in the browser, so they need it. It is 230KB compressed and takes about 5 seconds to arrive on a slow phone.

So that nobody looks at an empty page until then, `pnpm build` writes the first 20 products into the page's HTML.

## The three stages

| Stage                    | Slow phone | What the visitor sees                               | What works                        |
| ------------------------ | ---------- | --------------------------------------------------- | --------------------------------- |
| 1. The HTML arrives      | 1 second   | The menu, 20 products and grey bars for the filters | Links                             |
| 2. React starts          | 3 seconds  | The same                                            | Search, amount, sort and view too |
| 3. The catalogue arrives | 5 seconds  | The full list and the filters                       | Everything                        |

In `src/routes/index.tsx`, `ListPending` draws stages 1 and 2, and `ListPage` draws stage 3. In stage 2 React draws its own copy of `ListPending` and hides the one from the HTML.

Using the search, amount, sort or view in stage 2 shows grey bars until stage 3, which is the first to have the products for it.

## Problems this causes, and what solves them

**Every visitor gets the same HTML.** It is made once, at build time, so it cannot know the visitor's screen size or theme. If JavaScript corrects it later, things jump or flash.

- Put both versions in the HTML and let CSS show the right one, ex. `md:hidden` or `dark:hidden`.
- Do not use `useMediaQuery` or `useTheme` for anything visible in stage 1. They are fine for what only stage 3 shows.
- React's first pass has to draw exactly what the HTML holds. Anything read from the address or the browser waits for `useIsClient`.

**A link like `/?cat=creatine` gets that HTML too,** and it holds protein.

- A small script in the HTML looks for the list's own keys, so a tracking parameter does not count, and sets `data-custom-list` on the page before anything is drawn.
- CSS then hides the products and shows grey bars until stage 3.

**Buttons can be tapped in stage 1, before React can answer.**

- A script in the HTML remembers the last tap. React repeats it when it starts. See `src/hooks/use-tap-before-react.ts`.

**`ListPage` replaces `ListPending`, and what the visitor was doing would be lost.**

- An amount, a sort or a search is kept in the URL.
- Opening the filters or being in the search box is not, so `src/hooks/use-loading-handoff.ts` passes that on.
- An open sort menu closes, and keyboard focus on a product is lost.

**The visitor can scroll before the full list is in.** The router would then move the page back to the top, and measuring the rows would nudge it.

- `src/router.tsx` leaves the first page where it is, and `src/hooks/use-virtual-rows.ts` keeps the rows above the screen for its first layout.
- Two cases still lose the place: going back to a list that was left before it loaded, and scrolling a page again while it reloads.

**On a fast connection React replaced the HTML before it was ever shown.**

- `src/client.tsx` starts React after the page is first drawn, or after half a second at most. `404.html`, which serves every product, is empty, so it starts there at once.

**Grey bars that differ in size from the real thing make the page jump.**

- `<FilterPanel isLoading>` draws the real filters, and `[data-skeleton]` in `src/styles.css` turns them grey. They are protein's filters, so a list with fewer of them, ex. accessories, still moves.

**The loading page would add to the script every page downloads.**

- `codeSplitGroupings` in the routes of `/` and `/b` gives theirs a file of its own.
- The cost is that a first visit to a list from another page has to load that file before it can draw anything. Links load it ahead when they are touched, and the search box when it gets the cursor. On a very slow connection the page can still be blank for a moment.

**The font arrives after the text, which then changes shape.**

- `src/font-preload.ts` loads it early on pages with text in their HTML. Products leave it out, since it would delay their scripts by 0.4 seconds on a slow phone.

## The other pages

- `/b` has only grey bars in its HTML, in its own `BundlesPending`.
- `/about` and `/privacy` have their whole text in it.
- Products, single bundles and unknown addresses get `404.html`, which is empty until React runs.

## Changing what is in the HTML

`src/lib/products/prerendered.ts` picks it from the snapshots, and `catalogue-plugin.ts` hands it to the pages. `FIRST_ROWS` in `src/lib/products/product-list.ts` sets how many products that is.

`e2e/loading.e2e.ts` tests each stage by holding back the scripts or the catalogue.

## Measuring speed

Measure a build, never `pnpm dev`, which sends 60 times as much.

1. Run `pnpm build`, then `pnpm preview`.
2. Open the address it prints in a private window, without extensions.
3. Run Lighthouse, and only compare mobile with mobile. Desktop scores are higher.
