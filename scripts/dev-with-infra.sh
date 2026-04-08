#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$ROOT_DIR"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

export DATABASE_URL="${DATABASE_URL:-postgresql://west_ai_cms:west_ai_cms_password@127.0.0.1:5432/west_ai_cms?schema=public}"
export REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6379}"
export MEDIA_STORAGE_DRIVER="${MEDIA_STORAGE_DRIVER:-s3}"
export S3_ENDPOINT="${S3_ENDPOINT:-http://127.0.0.1:9000}"
export S3_BUCKET="${S3_BUCKET:-west-ai-cms-media}"
export S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-west-ai-cms}"
export S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-west-ai-cms-secret}"
export S3_REGION="${S3_REGION:-us-east-1}"
export S3_PUBLIC_BASE_URL="${S3_PUBLIC_BASE_URL:-http://127.0.0.1:9000/west-ai-cms-media}"
export MEDIA_PUBLIC_BASE_URL="${MEDIA_PUBLIC_BASE_URL:-http://127.0.0.1:9000/west-ai-cms-media}"
export AUTH_SECRET="${AUTH_SECRET:-west-ai-cms-dev-auth-secret}"
export PREVIEW_TOKEN_SECRET="${PREVIEW_TOKEN_SECRET:-west-ai-cms-dev-preview-secret}"
export CMS_DEMO_MODE="${CMS_DEMO_MODE:-true}"
export CMS_DEMO_EMAIL="${CMS_DEMO_EMAIL:-admin@acme.test}"
export CMS_DEMO_WORKSPACE_SLUG="${CMS_DEMO_WORKSPACE_SLUG:-acme}"
export CMS_DEMO_WORKSPACE_ID="${CMS_DEMO_WORKSPACE_ID:-workspace_acme}"
export CMS_DEMO_WORKSPACE_NAME="${CMS_DEMO_WORKSPACE_NAME:-Acme Publishing}"
export CMS_DEMO_USER_ID="${CMS_DEMO_USER_ID:-user_admin}"
export CMS_APP_URL="${CMS_APP_URL:-http://127.0.0.1:3000}"
export SITE_APP_URL="${SITE_APP_URL:-http://127.0.0.1:3001}"

printf '检查本地端口...\n'
if ! bash "$ROOT_DIR/scripts/check-ports.sh"; then
  printf '尝试安全释放可识别的本地开发进程...\n'
  bash "$ROOT_DIR/scripts/free-local-dev-ports.sh"
  bash "$ROOT_DIR/scripts/check-ports.sh"
fi

printf '启动 Docker 基础设施...\n'
docker compose up -d

wait_for_tcp() {
  local host="$1"
  local port="$2"
  local label="$3"
  local attempts=60

  for ((i = 1; i <= attempts; i++)); do
    if (echo >"/dev/tcp/${host}/${port}") >/dev/null 2>&1; then
      printf '%s 已就绪。\n' "$label"
      return 0
    fi
    sleep 1
  done

  printf '%s 未在超时时间内就绪。\n' "$label" >&2
  return 1
}

wait_for_http() {
  local url="$1"
  local label="$2"
  local attempts=60

  for ((i = 1; i <= attempts; i++)); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      printf '%s 已就绪。\n' "$label"
      return 0
    fi
    sleep 1
  done

  printf '%s 未在超时时间内就绪。\n' "$label" >&2
  return 1
}

wait_for_tcp 127.0.0.1 5432 PostgreSQL
wait_for_tcp 127.0.0.1 6379 Redis
wait_for_http "http://127.0.0.1:9000/minio/health/live" MinIO

printf '生成 Prisma Client...\n'
pnpm db:generate

printf '推送数据库结构...\n'
pnpm --filter @west-ai-cms/db prisma db push --accept-data-loss

printf '写入种子数据...\n'
pnpm db:seed

cleanup() {
  local exit_code=$?

  if [[ -n "${WORKER_PID:-}" ]] && kill -0 "$WORKER_PID" >/dev/null 2>&1; then
    kill "$WORKER_PID" >/dev/null 2>&1 || true
  fi

  if [[ -n "${CMS_PID:-}" ]] && kill -0 "$CMS_PID" >/dev/null 2>&1; then
    kill "$CMS_PID" >/dev/null 2>&1 || true
  fi

  if [[ -n "${SITE_PID:-}" ]] && kill -0 "$SITE_PID" >/dev/null 2>&1; then
    kill "$SITE_PID" >/dev/null 2>&1 || true
  fi

  wait "${WORKER_PID:-}" "${CMS_PID:-}" "${SITE_PID:-}" 2>/dev/null || true
  exit "$exit_code"
}

trap cleanup INT TERM EXIT

printf '启动 worker...\n'
(cd "$ROOT_DIR" && pnpm worker) &
WORKER_PID=$!

printf '启动 CMS（3000）...\n'
(cd "$ROOT_DIR/apps/cms" && pnpm exec next dev --hostname 127.0.0.1 --port 3000) &
CMS_PID=$!

printf '启动站点（3001）...\n'
(cd "$ROOT_DIR/apps/site" && pnpm exec next dev --hostname 127.0.0.1 --port 3001) &
SITE_PID=$!

printf '等待宿主机应用就绪...\n'
wait_for_http "http://127.0.0.1:3000/login" CMS
wait_for_http "http://127.0.0.1:3001/zh-CN" Site

printf '本地应用已启动：CMS=%s，Site=%s。\n' "$CMS_APP_URL" "$SITE_APP_URL"

wait "$WORKER_PID" "$CMS_PID" "$SITE_PID"
