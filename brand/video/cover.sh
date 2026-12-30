#!/usr/bin/env bash
# cover.sh: the picture to upload as the video's thumbnail, as out/cover.png
node node_modules/@remotion/cli/remotion-cli.js still out/bundle Cover out/cover.png --log=error "--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe" > /dev/null 2>&1
