#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$ROOT_DIR"

if [ ! -f "assets/images/iotaim_logo.webp" ] || [ "assets/images/iotaim_logo.png" -nt "assets/images/iotaim_logo.webp" ]; then
  convert assets/images/iotaim_logo.png -resize 216x76 -strip -quality 85 assets/images/iotaim_logo.webp
fi

ls -lh assets/images/iotaim_logo.webp
node tests/smoke.mjs

rm -rf _site
mkdir -p _site
cp index.html 404.html robots.txt sitemap.xml llms.txt _headers _redirects _site/
cp -r en cozumler assets .well-known _site/

npx wrangler pages deploy
