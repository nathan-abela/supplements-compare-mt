#!/usr/bin/env bash
# render.sh <composition> <frames> <out.mp4>: the full render with motion blur, averaged from ten samples a frame.
# Rendered in three parts at once.
set -e
id=$1; total=$(($2 * 10)); out=$3; name=${3%.mp4}
step=$(((total + 2) / 3))
for i in 0 1 2; do
  last=$(((i + 1) * step - 1)); [ $last -ge $total ] && last=$((total - 1))
  JOBS=5 BUNDLE=${BUNDLE:-src/index.ts} bash draft.sh "$id-samples" "$name-part$i.mp4" --crf=5 --pixel-format=yuv444p "--frames=$((i * step))-$last" &
done
wait
printf "file '%s'\n" "$(basename "$name")"-part{0,1,2}.mp4 > "$name-parts.txt"
ffmpeg -v error -y -f concat -i "$name-parts.txt" -vf "tmix=frames=10,select='eq(mod(n\,10)\,9)',setpts=N/(30*TB),scale=in_range=full:out_range=tv,format=yuv420p" -r 30 -c:v libx264 -crf 15 -preset slow -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart "$out"
rm "$name"-part{0,1,2}.mp4 "$name-parts.txt"
