#!/usr/bin/env bash
# Run after building both the server edition and standalone HTML.
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/release"
stage=$(mktemp -d "$out/package.XXXXXXXX")
mkdir -p "$stage/Platebound/node_modules"
git archive HEAD | tar -xf - -C "$stage/Platebound"
cp -R dist "$stage/Platebound/"
cp -R node_modules/ws "$stage/Platebound/node_modules/"
cp "$out/Platebound.html" docs/开始游戏.txt "$stage/Platebound/"
(
  cd "$stage"
  zip -qr Platebound-Demo.zip Platebound
  unzip -tq Platebound-Demo.zip
  cd Platebound
  node --test tests/rooms.test.js tests/replay.test.js
)
mv "$stage/Platebound-Demo.zip" "$out/"
