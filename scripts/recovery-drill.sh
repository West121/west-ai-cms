#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

if [[ $# -lt 1 ]]; then
  echo "用法: bash scripts/recovery-drill.sh <dump.sql>" >&2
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

TEMP_DB_PREFIX="${RECOVERY_DRILL_DB_PREFIX:-drill_restore}"
TEMP_DB="${TEMP_DB_PREFIX}_$(date +"%Y%m%d%H%M%S")_$$"
DRILL_CREATED="false"
DRILL_CLEANUP_RUNNING="false"

compose_psql() {
  local database_name="$1"
  shift

  "$DOCKER_BIN" compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
    psql -U "${POSTGRES_USER}" -d "$database_name" -v ON_ERROR_STOP=1 "$@"
}

cleanup() {
  if [[ "${DRILL_CREATED}" != "true" ]]; then
    return
  fi

  if [[ "${DRILL_CLEANUP_RUNNING}" == "true" ]]; then
    return
  fi

  DRILL_CLEANUP_RUNNING="true"
  compose_psql "${POSTGRES_DB}" <<SQL >/dev/null
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = '${TEMP_DB}'
  AND pid <> pg_backend_pid();
SQL
  "$DOCKER_BIN" compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
    psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -v ON_ERROR_STOP=1 -c \
    "DROP DATABASE IF EXISTS \"${TEMP_DB}\" WITH (FORCE);"
}

trap cleanup EXIT

echo "创建临时演练数据库: ${TEMP_DB}"
compose_psql "${POSTGRES_DB}" -c "CREATE DATABASE \"${TEMP_DB}\" OWNER \"${POSTGRES_USER}\";"
DRILL_CREATED="true"

echo "导入备份: ${DUMP_FILE}"
"$DOCKER_BIN" compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -T postgres \
  psql -U "${POSTGRES_USER}" -d "${TEMP_DB}" -v ON_ERROR_STOP=1 <"$DUMP_FILE"

echo "执行最小校验 SQL"
TABLE_COUNT="$(compose_psql "${TEMP_DB}" -Atc "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d '[:space:]')"
if [[ "${TABLE_COUNT}" =~ ^[0-9]+$ ]]; then
  if (( TABLE_COUNT <= 0 )); then
    echo "演练失败：public schema 中未发现任何表" >&2
    exit 1
  fi
else
  echo "演练失败：无法解析表数量" >&2
  exit 1
fi

compose_psql "${TEMP_DB}" <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'workspaces'
  ) THEN
    RAISE EXCEPTION 'missing workspaces table';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM workspaces
  ) THEN
    RAISE EXCEPTION 'workspaces table is empty';
  END IF;
END
$$;
SQL

echo "恢复演练通过，临时数据库: ${TEMP_DB}"
