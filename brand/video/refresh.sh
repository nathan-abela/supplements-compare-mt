#!/usr/bin/env bash
# refresh.sh: builds the site again and reads every price and page in the video from it. Run after a crawl, then render.sh.
# Stops when a scene's words no longer match the prices, ex. when fewer than five shops have the tub.
set -e
cd "$(dirname "$0")"
(cd ../.. && pnpm build > /dev/null)
node capture/serve.mjs > /dev/null & server=$!
trap 'kill $server 2> /dev/null' EXIT
sleep 1
mkdir -p src/data
node capture/prices.mjs
node capture/heap.mjs & heap=$!
node capture/screens.mjs
wait $heap
node node_modules/@remotion/cli/remotion-cli.js bundle src/index.ts --out-dir=out/bundle --log=error > /dev/null 2>&1
