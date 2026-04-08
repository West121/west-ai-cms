#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

if [[ $# -lt 1 ]]; then
  echo "用法: bash scripts/restore-postgres.sh <dump.sql>" >&2
  exit 1
fi

DUMP_FILE="$1"
if [[ ! -f "$DUMP_FILE" ]]; then
  echo "找不到备份文件: $DUMP_FILE" >&2
  exit 1
fi

# shellcheck disable=SC1091
source "$ROOT_DIR/scripts/lib/load-env.sh"
ENV_FILE="$(resolve_env_file "${ENV_FILE:-.env.production}" ".env.production.example" || true)"
load_env_defaults "$ENV_FILE"

DOCKER_BIN="${DOCKER_BIN:-docker}"

echo "将 $DUMP_FILE 恢复到 ${POSTGRES_DB}"
cat "$DUMP_FILE" | "$DOCKER_BIN" compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"

echo "完成"
