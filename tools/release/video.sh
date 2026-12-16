#!/bin/bash
# Builds the two CrazyGames preview videos from the raw recordings and the covers: the cover as the opening frame for
# 0.8 s, then the game from the title on, 19.5 s in all, H.264 without sound.
#   tools/release/video.sh outDir
set -e
cd "$(dirname "$0")/../.."
OUT=${1:-docs/design/covers}
TMP=${TMP_DIR:-/tmp/pt-video}
node tools/release/video.ts landscape $TMP
node tools/release/video.ts portrait $TMP
for spec in landscape:1920:1080:cover-landscape-1920x1080.jpg portrait:1080:1620:cover-portrait-800x1200.jpg; do
  IFS=: read name w h cover <<< "$spec"
  # The first second of the recording is the page loading; the game starts on the title.
  ffmpeg -v error -y -loop 1 -t 0.8 -i "docs/design/covers/$cover" -ss 1.2 -i "$TMP/raw-$name.webm" -filter_complex \
    "[0:v]scale=$w:$h:force_original_aspect_ratio=increase,crop=$w:$h,setsar=1,fps=30[c];[1:v]scale=$w:$h,setsar=1,fps=30[g];[c][g]concat=n=2:v=1:a=0[v]" \
    -map "[v]" -t 19.5 -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart -an "$OUT/preview-$name-${w}x$h.mp4"
done
ls -la "$OUT"/preview-*.mp4
