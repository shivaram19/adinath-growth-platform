#!/usr/bin/env bash
# Thumbnail the permutation renders for the showcase site.
# full/pNNN.png (gitignored) -> thumbs/pNNN.jpg (committed, 216x270).
set -e
cd "$(dirname "$0")"
mkdir -p thumbs
for f in full/p*.png; do
  b=$(basename "$f" .png)
  convert "$f" -resize 216x270 -quality 78 "thumbs/$b.jpg"
done
echo "thumbs: $(ls thumbs | wc -l)"
