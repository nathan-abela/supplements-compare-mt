#!/usr/bin/env bash
# draft.sh <composition> <out.mp4> [extra render flags]: half size unless told otherwise
id=$1; file=$2; shift 2
node node_modules/@remotion/cli/remotion-cli.js render "${BUNDLE:-src/index.ts}" "$id" "$file" --log=error --concurrency=${JOBS:-8} "--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe" "$@" 2>&1 | grep -vE "zod|Version mismatch|^\S*-----|resolve|breakages|React context|Type errors|Failed renders|Make sure|Remove the|Extra packages|versions --log|^\s*$"
