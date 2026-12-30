#!/usr/bin/env bash
# sheet.sh <video> <out.png> <frames, comma separated> <columns> [tile width]
sel=$(echo "$3" | sed 's/[0-9]\+/eq(n\\,&)/g; s/,eq/+eq/g')
ffmpeg -v error -y -i "$1" -vf "select='$sel',scale=${5:-300}:-1,tile=$4x$(( ($(echo "$3" | tr ',' '\n' | wc -l) + $4 - 1) / $4 )):padding=6" -frames:v 1 -update 1 "$2"
