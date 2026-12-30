# Brand

The mark is a supplement tub on an app-icon tile. The wordmark is "Supplement Prices Malta".

![The mark in the top bar, a browser tab and a phone home screen](sheets/in-use.svg)

## Files

| File                                                      | What it is                                               |
| --------------------------------------------------------- | -------------------------------------------------------- |
| `logo/icon.svg`                                           | The mark in colour                                       |
| `logo/icon-one-colour-on-light.svg`, `...-on-dark.svg`    | The mark in one colour, for where gradients cannot go    |
| `logo/lockup-on-light.svg`, `logo/lockup-on-dark.svg`     | The mark beside the wordmark                             |
| `logo/wordmark-on-light.svg`, `logo/wordmark-on-dark.svg` | The wordmark alone                                       |
| `png/icon-16.png` to `png/icon-512.png`                   | The mark at 16, 32, 48, 180, 192 and 512px               |
| `png/apple-touch-icon.png`                                | The mark with a full square tile, for phone home screens |
| `generate.py`                                             | Writes the files above                                   |
| `og-image.ts`                                             | Writes `public/og.png`, the share image                  |
| `packs.ts`                                                | The supplement packs in the share image                  |
| `video`                                                   | The video that shows the site, with its own README       |

On the site the mark is drawn by `src/components/logo.tsx`, which takes its blue from the `primary` token.

## Changing the mark

The numbers at the top of `generate.py` are the mark. Change them there and in `src/components/logo.tsx`, then run:

```sh
pip install fonttools brotli uharfbuzz resvg-py pillow
python brand/generate.py
```

It also writes `favicon.svg`, `favicon.png` and `apple-touch-icon.png` in `public`.

## Share image

![A list of protein ranked by the cost of 1kg](../public/og.png)

`public/og.png` is shown when a link to the site is shared, and at the top of the repo's README. It shows the cheapest way to 1kg of protein above three well-known products of other types, with each pack drawn in the shape and colours of the real one and no brand names or logos. The rows are typed into `og-image.ts` and the packs are drawn in `packs.ts`, so a crawl does not change them. After an edit, run:

```sh
node brand/og-image.ts
```

It needs Google Chrome.

## Sizes and versions

![The mark from 16px to 128px, in colour and in one colour, on light and dark](sheets/sizes-and-versions.svg)

- 16px is the smallest size. The top bar uses 24px.
- Use the colour mark on any ground. The one colour mark is for print and single-ink uses.

## Wordmark

| Part              | Setting                                 |
| ----------------- | --------------------------------------- |
| Typeface          | Archivo, 88% width                      |
| Supplement Prices | Weight 700                              |
| Malta             | Weight 400, same colour                 |
| Beside the mark   | 16px text, 24px mark, 10px gap          |
| In the SVG files  | Outlines, so no font needs to be loaded |

## Colours

![The mark's colours with their hex values](sheets/colours.svg)

## Construction

![The mark on its 48 unit grid with its guides](sheets/construction.svg)

The mark sits on a 48 unit grid, centred on 24. Every edge is on an even number, so at 24px each one lands on a whole pixel.

| Part | Left to right      | Top to bottom | Corner radius                 |
| ---- | ------------------ | ------------- | ----------------------------- |
| Tile | 2 to 46            | 2 to 46       | 14                            |
| Lid  | 14 to 34           | 6 to 12       | 2                             |
| Body | 10 to 38           | 14 to 42      | 8 at the top, 4 at the bottom |
| Eyes | 18 to 22, 26 to 30 | 22 to 30      | 2                             |

The lid has five ribs, 2 wide and 2 apart, the middle one on the centre line. The tub's shadow is the tub moved down 2.
