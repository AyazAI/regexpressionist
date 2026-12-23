#!/bin/sh
# The first 16 MB of each Quick, Draw! category, about 24,000 usable drawings.
cd "$(dirname "$0")" && mkdir -p data && cd data
for name in cat fish house tree star sun butterfly umbrella flower snowman bicycle "smiley face"; do
  curl -f -r 0-16000000 -o "$(echo "$name" | tr ' ' _).ndjson" "https://storage.googleapis.com/quickdraw_dataset/full/simplified/$(echo "$name" | sed 's/ /%20/').ndjson"
done
