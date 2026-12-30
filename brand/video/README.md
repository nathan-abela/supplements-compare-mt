# The video

A 27 second, silent, 1080x1350 video that shows the site, made in Remotion. Boxes are always prices. Circles are always tubs seen from above, and their area is the weight.

| Starts | Scene in `src/scenes`      | Picture                                                                        | Words                                                   |
| ------ | -------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| 0s     | `opening.tsx`              | Prices for 1kg of creatine fall on a heap, the lowest one last                 | What does 1kg of creatine cost?, then Lowest: the price |
| 4s     | `opening.tsx`, from `list` | The cards take their rows in the creatine list                                 | Supplement prices in Malta                              |
| 7s     | `amount.tsx`               | A 1kg tub splits into four 250g, one taps the amount, and the list ranks again | Pick an amount                                          |
| 12s    | `shops.tsx`                | A 2kg tub turns into its photo, and a price from each shop lands in its table  | Same tub, different shops                               |
| 17s    | `tour.tsx`                 | The table makes way for four other categories                                  | Vitamins, snacks, drinks and more                       |
| 23s    | `tour.tsx`, from `RACE`    | The full list races from its first product to its last                         | Supplement Prices Malta                                 |

To change something:

| What                               | Where                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------ |
| When a scene starts                | `START` in `src/video.ts`                                                |
| The words, and when they show      | `LINES` in `src/root.tsx`                                                |
| Where the logo looks and blinks    | `GLANCES` and `blinks` in `src/root.tsx`, drawn by `src/parts/logo.tsx`  |
| How the price cards fall           | `CARDS` and `LAYOUT` in `capture/heap.mjs`, then run it                  |
| Which products the last list shows | `STRETCHES` and `LANDS_ON` in `capture/screens.mjs`                      |
| Which categories the tour stops at | `STOPS` in `src/scenes/tour.tsx`, and `SCREENS` in `capture/screens.mjs` |

The last two scenes differ from the site: the title and filters are cut from between the categories and the list, the counts are hidden, and rows without a photo are left out. The four categories show one product per brand, and the full list jumps ahead several times between its first product and its last.

The heap is what a single 1kg creatine tub costs in stock, each brand at its cheapest, then the lowest cost of 1kg in whole packs. Nothing is typed in by hand: `capture/prices.mjs` reads the snapshots, and `capture/screens.mjs` photographs the built site and measures where each price sits.

## Commands

Install once with `pnpm install --ignore-workspace`. Everything needs Chrome and ffmpeg.

| Command                                              | What it does                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `bash refresh.sh`                                    | After a crawl: builds the site and reads all prices and pages again. Stops if the words no longer match |
| `bash look.sh 0 803`                                 | Quick half size draft of some frames, as `out/look.mp4`                                                 |
| `bash render.sh Video 804 out/video.mp4`             | The full video with motion blur, about 6 minutes                                                        |
| `bash cover.sh`                                      | The cover, as `out/cover.png`. Run `look.sh` or `refresh.sh` before it                                  |
| `bash sheet.sh <video> <out.png> <frames> <columns>` | Lays frames side by side to check them                                                                  |

`src/parts` has what the scenes share, and `src/data` the prices and places the captures write. Git leaves out the renders, the captures and the files `refresh.sh` writes, so run it once before the first render.
