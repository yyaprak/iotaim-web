#!/usr/bin/env bash
set -euo pipefail

# Cloudflare Cache Rules & Cache Purge CLI Aracı
# Gereksinimler: CF_API_TOKEN ve CF_ZONE_ID ortam değişkenleri (veya .env içinde)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

CF_API_TOKEN="${CF_API_TOKEN:-}"
CF_ZONE_ID="${CF_ZONE_ID:-}"

if [ -z "$CF_API_TOKEN" ] || [ -z "$CF_ZONE_ID" ]; then
  echo "HATA: CF_API_TOKEN ve CF_ZONE_ID tanımlı olmalıdır."
  exit 1
fi

API_BASE="https://api.cloudflare.com/client/v4/zones/$CF_ZONE_ID"

if [ "${1:-}" = "--purge" ]; then
  echo "Cloudflare önbelleği temizleniyor..."
  curl -sS --fail-with-body -X POST "$API_BASE/purge_cache" \
    -H "Authorization: Bearer $CF_API_TOKEN" \
    -H "Content-Type: application/json" \
    --data '{"purge_everything":true}'
  echo
  exit 0
fi

echo "Cloudflare Edge Cache Rules uygulanıyor..."
PAYLOAD='{
  "description": "iotaim.com static edge caching rules",
  "rules": [
    {
      "action": "set_cache_settings",
      "action_parameters": {
        "cache": true,
        "edge_ttl": { "mode": "override_origin", "default": 2592000 },
        "browser_ttl": { "mode": "override_origin", "default": 2592000 }
      },
      "expression": "(starts_with(http.request.uri.path, \"/assets/\"))",
      "description": "Cache static assets for 30 days",
      "enabled": true
    },
    {
      "action": "set_cache_settings",
      "action_parameters": {
        "cache": true,
        "edge_ttl": { "mode": "override_origin", "default": 3600 },
        "browser_ttl": { "mode": "respect_origin" }
      },
      "expression": "(http.request.uri.path in {\"/\" \"/en/\" \"/sitemap.xml\" \"/robots.txt\" \"/llms.txt\"}) or starts_with(http.request.uri.path, \"/cozumler/\")",
      "description": "Cache HTML and SEO files at edge for 1 hour",
      "enabled": true
    }
  ]
}'

curl -sS --fail-with-body -X PUT \
  "$API_BASE/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data "$PAYLOAD"
echo
