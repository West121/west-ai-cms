#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

# shellcheck disable=SC1091
source "$ROOT_DIR/scripts/lib/load-env.sh"
ENV_FILE="$(resolve_env_file "${ENV_FILE:-}" "$ROOT_DIR/.env" || true)"
load_env_defaults "$ENV_FILE"

CMS_URL="${CMS_APP_URL:-http://127.0.0.1:3000}"
SITE_URL="${SITE_APP_URL:-http://127.0.0.1:3001}"

check_endpoint() {
  local url="$1"
  local label="$2"

  printf '检查 %s: %s\n' "$label" "$url"
  curl -fsS "$url" | sed 's/^/  /'
  printf '\n'
}

check_endpoint "$CMS_URL/api/health" "CMS health"
check_endpoint "$CMS_URL/api/ready" "CMS ready"
check_endpoint "$SITE_URL/api/health" "Site health"
check_endpoint "$SITE_URL/api/ready" "Site ready"

if [[ -n "${S3_ENDPOINT:-}" ]]; then
  printf '检查对象存储端点: %s\n' "$S3_ENDPOINT"
  curl -fsS "$S3_ENDPOINT" >/dev/null || true
fi
