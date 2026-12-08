#!/bin/bash
# Takes the newest downloaded ChatGPT image for a batch and turns it into card art.
#   scripts/card-art/take.sh <label> <TL> <TR> <BL> <BR>    a 2x2 grid (card ids by position)
#   scripts/card-art/take.sh <label> <ID>                   a single image
# Copies Downloads/<label>-*.png to $ART/raw (originals, kept out of git), logs it in $ART/jobs.txt,
# writes a preview $ART/<label>.jpg to look at, and cuts the cards into $ART/out/<ID>.jpg.
# Then: cp $ART/out/*.jpg assets/cards/ && node scripts/card-art/map.js
set -e
DL=${DOWNLOADS:-/mnt/c/Users/orozc/Downloads}
ART=${ART:-$HOME/.cache/myths-art}
HERE=$(cd "$(dirname "$0")" && pwd)
label=$1; shift
mkdir -p "$ART/raw" "$ART/out"
f=$(ls -t "$DL/$label"-*.png | head -1)
b=$(basename "$f")
cp "$f" "$ART/raw/"
echo "$b $*" >> "$ART/jobs.txt"
node -e 'const J=require(process.argv[1]);J.read(process.argv[2]).then(i=>i.resize(1152,768).quality(85).writeAsync(process.argv[3]))' \
  "$HERE/../../node_modules/jimp-compact" "$ART/raw/$b" "$ART/$label.jpg"
node "$HERE/split.js" "$ART/out" "$ART/raw/$b" "$@" > /dev/null
echo "preview $ART/$label.jpg; cut $b -> $*"
