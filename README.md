<p align="center">
  <a href="https://nathan-abela.github.io/supplements-compare-mt/"><img src="public/og.png" alt="Supplement Prices Malta: compare supplement prices across Maltese shops, beside a list of protein ranked by the cost of 1kg" /></a>
</p>

<h1 align="center">Supplement Prices Malta</h1>

<p align="center">
  Compares gym supplement prices across Maltese online shops.
</p>

<p align="center">
  <a href="https://tanstack.com/start"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/TanStack%20Start-ffffff.svg?logo=tanstack&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/TanStack%20Start-000000.svg?logo=tanstack&logoColor=white&variant=branded&size=xs" alt="TanStack Start" /></picture></a>
  <a href="https://react.dev"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/React-ffffff.svg?logo=react&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/React-000000.svg?logo=react&logoColor=white&variant=branded&size=xs" alt="React" /></picture></a>
  <a href="https://www.typescriptlang.org"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/TypeScript-ffffff.svg?logo=typescript&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/TypeScript-000000.svg?logo=typescript&logoColor=white&variant=branded&size=xs" alt="TypeScript" /></picture></a>
  <a href="https://tailwindcss.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Tailwind%20CSS-ffffff.svg?logo=tailwindcss&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/Tailwind%20CSS-000000.svg?logo=tailwindcss&logoColor=white&variant=branded&size=xs" alt="Tailwind CSS" /></picture></a>
  <a href="https://ui.shadcn.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/shadcn%2Fui-ffffff.svg?logo=shadcnui&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/shadcn%2Fui-000000.svg?logo=shadcnui&logoColor=white&variant=branded&size=xs" alt="shadcn/ui" /></picture></a>
  <a href="https://viteplus.dev"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Vite%2B-ffffff.svg?logo=vite&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/Vite%2B-000000.svg?logo=vite&logoColor=white&variant=branded&size=xs" alt="Vite+" /></picture></a>
  <a href="https://pnpm.io"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/pnpm-ffffff.svg?logo=pnpm&logoColor=black&variant=branded&size=xs" /><img src="https://shieldcn.dev/badge/pnpm-000000.svg?logo=pnpm&logoColor=white&variant=branded&size=xs" alt="pnpm" /></picture></a>
</p>
<p align="center">
  <a href="https://github.com/nathan-abela/supplements-compare-mt/actions/workflows/deploy.yml"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/ci/nathan-abela/supplements-compare-mt.svg?size=xs&mode=dark" /><img src="https://shieldcn.dev/github/ci/nathan-abela/supplements-compare-mt.svg?size=xs&mode=light" alt="Deploy" /></picture></a>
  <a href="https://github.com/nathan-abela/supplements-compare-mt/blob/main/LICENSE"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/license/nathan-abela/supplements-compare-mt.svg?size=xs&mode=dark" /><img src="https://shieldcn.dev/github/license/nathan-abela/supplements-compare-mt.svg?size=xs&mode=light" alt="License" /></picture></a>
  <a href="https://github.com/nathan-abela/supplements-compare-mt/stargazers"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/github/stars/nathan-abela/supplements-compare-mt.svg?size=xs&mode=dark" /><img src="https://shieldcn.dev/github/stars/nathan-abela/supplements-compare-mt.svg?size=xs&mode=light" alt="Stars" /></picture></a>
  <a href="https://github.com/nathan-abela/supplements-compare-mt"><picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/views/repo/nathan-abela/supplements-compare-mt.svg?size=xs&mode=dark" /><img src="https://shieldcn.dev/views/repo/nathan-abela/supplements-compare-mt.svg?size=xs&mode=light" alt="Views" /></picture></a>
</p>

<p align="center">
  <a href="https://nathan-abela.github.io/supplements-compare-mt/">Website</a> ·
  <a href="https://nathan-abela.github.io/supplements-compare-mt/about/">How prices are compared</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#updating-prices">Updating prices</a>
</p>

## What it does

- Compares the cost of a chosen amount (ex. 1kg) across shops and pack sizes
- Sets each bundle against buying its items one by one at the same shop
- Links every result to its page at the shop
- Keeps price history in JSON files in this repo

## Getting started

```sh
pnpm install
pnpm dev
```

| Command              | What it does                                                         |
| -------------------- | -------------------------------------------------------------------- |
| `pnpm dev`           | Dev server at `http://localhost:3000/supplements-compare-mt/`        |
| `pnpm build`         | Prerenders the site to `dist/client`                                 |
| `pnpm check`         | Format, lint and typecheck in one pass. `pnpm fix` applies the fixes |
| `pnpm test run`      | Runs the tests once                                                  |
| `pnpm check:ui`      | Opens the site in Chrome and checks layout and common tasks          |
| `pnpm clean`         | Deletes `node_modules`, build and test output.                       |
| `pnpm normalise`     | Rebuilds snapshots and history from saved feeds. Contacts no shop    |
| `pnpm crawl [shops]` | Fetches the feed of each shop, then normalises                       |
| `pnpm review`        | Writes `data/review/matching.md`, a report on how listings match     |

## Updating prices

Update every shop, or name one or several by id:

```sh
pnpm crawl
pnpm crawl j-supps boost
```

| Shop ID                 | Shop                  | Usual time     |
| ----------------------- | --------------------- | -------------- |
| `protein-malta`         | Protein Malta         | Under 1 minute |
| `malta-elite-supps`     | Malta Elite Supps     | 3 minutes      |
| `j-supps`               | J Supps Malta         | 30 minutes     |
| `prime-health`          | Prime Health          | Under 1 minute |
| `boost`                 | Boost                 | Under 1 minute |
| `supplemented-malta`    | Supplemented Malta    | Under 1 minute |
| `supplements-malta`     | Supplements Malta     | 2 minutes      |
| `malta-nutrition`       | Malta Nutrition       | 12 minutes     |
| `titan-fuel`            | Titan Fuel            | Under 1 minute |
| `top-supplements-malta` | Top Supplements Malta | 50 minutes     |
| `xxl-nutrition`         | XXL Nutrition Malta   | Under 1 minute |

J Supps Malta and Top Supplements Malta take the longest, since they have no product feed and every product page is opened on its own.

To rebuild from the saved feeds without loading any shop (this also takes shop ids):

```sh
pnpm normalise
```

To write the matching report:

```sh
pnpm review
```

The saved feeds live in `data/raw`, which is not committed. A fresh clone has to fetch a shop with `pnpm crawl` before `pnpm normalise` can rebuild it.

### How it reads the shops

- Requests are paced per host and back off when a shop is busy
- It stops when a shop refuses it, ex. with a challenge or repeated errors, and does not try to work around it
- It reads the shops through Google Chrome, which needs to be installed

## Where things are

- `src/lib` - the logic: offers, pack sizes, prices, bundles, search
- `src/routes` and `src/components` - the site
- `crawler` - reads the shops and builds the offers
- `data/bundle-contents.json` - what each bundle holds
- `data/snapshots` - the latest state of each shop
- `data/history` - price changes over time

See `AGENTS.md` for the full layout and conventions.

Prices come from the site of each shop. This project is not affiliated with any of them.

## Licence

[AGPL-3.0](LICENSE). Shop names, prices and pictures belong to the shops.
