#!/usr/bin/env bash
# look.sh <first> <last>: a quick half size draft of some frames, as out/look.mp4
node node_modules/@remotion/cli/remotion-cli.js bundle src/index.ts --out-dir=out/bundle --log=error > /dev/null 2>&1
from=$1; step=$((($2 - $1 + 3) / 3))
for i in 0 1 2; do
  a=$((from + i * step)); b=$((a + step - 1)); [ $b -gt $2 ] && b=$2
  JOBS=4 BUNDLE=out/bundle bash draft.sh Video "out/look$i.mp4" --scale=0.5 --crf=18 "--frames=$a-$b" &
done
wait
printf "file 'look%s.mp4'\n" 0 1 2 > out/look.txt
ffmpeg -v error -y -f concat -i out/look.txt -c copy out/look.mp4
