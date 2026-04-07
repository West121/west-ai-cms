#!/usr/bin/env bash

set -euo pipefail

PORTS=(3000 3001 5432 6379 9000 9001)

compose_postgres_id="$(docker compose ps -q postgres 2>/dev/null || true)"
compose_redis_id="$(docker compose ps -q redis 2>/dev/null || true)"
compose_minio_id="$(docker compose ps -q minio 2>/dev/null || true)"
compose_infra_running=0

if [[ -n "$compose_postgres_id" && -n "$compose_redis_id" && -n "$compose_minio_id" ]]; then
  compose_infra_running=1
fi

safe_to_kill() {
  local port="$1"
  local command_name="$2"
  local command_args="$3"

  case "$port" in
    3000|3001)
      [[ "$command_name" =~ (node|next|pnpm|npm|bun|turbo) ]] || [[ "$command_args" =~ (next[[:space:]]+dev|turbo[[:space:]]+dev|pnpm[[:space:]]+dev|npm[[:space:]]+run[[:space:]]+dev|bun[[:space:]]+run[[:space:]]+dev) ]]
      ;;
    5432)
      [[ "$command_name" =~ (postgres|postmaster) ]] || [[ "$command_args" =~ postgres ]]
      ;;
    6379)
      [[ "$command_name" =~ redis ]] || [[ "$command_args" =~ redis ]]
      ;;
    9000|9001)
      [[ "$command_name" =~ minio ]] || [[ "$command_args" =~ minio ]]
      ;;
    *)
      return 1
      ;;
  esac
}

kill_pid() {
  local pid="$1"

  kill -TERM "$pid" 2>/dev/null || true

  for _ in 1 2 3 4 5; do
    sleep 1
    if ! kill -0 "$pid" 2>/dev/null; then
      return 0
    fi
  done

  kill -KILL "$pid" 2>/dev/null || true
}

for port in "${PORTS[@]}"; do
  pids="$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"

  if [[ -z "$pids" ]]; then
    printf '端口 %s: 已空闲\n' "$port"
    continue
  fi

  while IFS= read -r pid; do
    [[ -z "$pid" ]] && continue
    command_name="$(ps -p "$pid" -o comm= 2>/dev/null | sed 's/^ *//;s/ *$//' || true)"
    command_args="$(ps -p "$pid" -o args= 2>/dev/null | sed 's/^ *//;s/ *$//' || true)"

    if [[ "$compose_infra_running" -eq 1 && "$command_name" == "com.docker.backend" && ( "$port" == "5432" || "$port" == "6379" || "$port" == "9000" || "$port" == "9001" ) ]]; then
      printf '跳过端口 %s: 这是本地 Docker 基础设施占用\n' "$port"
      continue
    fi

    if safe_to_kill "$port" "$command_name" "$command_args"; then
      printf '释放端口 %s: 终止 PID=%s %s\n' "$port" "$pid" "${command_name:-unknown}"
      kill_pid "$pid"
    else
      printf '跳过端口 %s: PID=%s %s 不在安全释放范围内\n' "$port" "$pid" "${command_name:-unknown}"
    fi
  done <<< "$pids"
done

if bash "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/scripts/check-ports.sh"; then
  printf '所有目标端口均已空闲。\n'
  exit 0
fi

printf '仍有端口被占用，请手动处理后重试。\n' >&2
exit 1
