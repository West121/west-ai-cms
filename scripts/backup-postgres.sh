#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

# shellcheck disable=SC1091
source "$ROOT_DIR/scripts/lib/load-env.sh"
ENV_FILE="$(resolve_env_file "${ENV_FILE:-.env.production}" ".env.production.example" || true)"
load_env_defaults "$ENV_FILE"

DOCKER_BIN="${DOCKER_BIN:-docker}"
OUTPUT_DIR="${OUTPUT_DIR:-$ROOT_DIR/backups}"
TIMESTAMP="$(date +"%Y%m%d-%H%M%S")"
OUTPUT_FILE="${1:-$OUTPUT_DIR/postgres-${TIMESTAMP}.sql}"

mkdir -p "$(dirname "$OUTPUT_FILE")"

echo "导出数据库到 $OUTPUT_FILE"
"$DOCKER_BIN" compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" >"$OUTPUT_FILE"

echo "完成"
