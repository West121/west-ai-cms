#!/usr/bin/env bash

set -euo pipefail

PORTS=(3000 3001 5432 6379 9000 9001)
busy_count=0

is_docker_infra_port() {
  local port="$1"
  local command_name="$2"
  local command_args="$3"

  [[ "$port" =~ ^(5432|6379|9000|9001)$ ]] || return 1
  [[ "$command_name" == "com.docker.backend" || "$command_args" == *"com.docker.backend"* ]]
}

compose_postgres_id="$(docker compose ps -q postgres 2>/dev/null || true)"
compose_redis_id="$(docker compose ps -q redis 2>/dev/null || true)"
compose_minio_id="$(docker compose ps -q minio 2>/dev/null || true)"
compose_infra_running=0

if [[ -n "$compose_postgres_id" && -n "$compose_redis_id" && -n "$compose_minio_id" ]]; then
  compose_infra_running=1
fi

for port in "${PORTS[@]}"; do
  pids="$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"

  if [[ -z "$pids" ]]; then
    printf '端口 %s: 空闲\n' "$port"
    continue
  fi

  while IFS= read -r pid; do
    [[ -z "$pid" ]] && continue
    command_name="$(ps -p "$pid" -o comm= 2>/dev/null | sed 's/^ *//;s/ *$//' || true)"
    command_args="$(ps -p "$pid" -o args= 2>/dev/null | sed 's/^ *//;s/ *$//' || true)"
    owner="$(ps -p "$pid" -o user= 2>/dev/null | sed 's/^ *//;s/ *$//' || true)"

    if [[ "$compose_infra_running" -eq 1 && "$command_name" == "com.docker.backend" && ( "$port" == "5432" || "$port" == "6379" || "$port" == "9000" || "$port" == "9001" ) ]]; then
      printf '端口 %s: 由本地 Docker 基础设施占用\n' "$port"
      continue
    fi

    if is_docker_infra_port "$port" "${command_name:-}" "${command_args:-}"; then
      printf '端口 %s: 由 Docker 基础设施占用，视为正常\n' "$port"
      continue
    fi

    printf '端口 %s: 占用 PID=%s 用户=%s 命令=%s\n' "$port" "$pid" "${owner:-未知}" "${command_name:-未知}"
    if [[ -n "$command_args" ]]; then
      printf '  %s\n' "$command_args"
    fi
    busy_count=1
  done <<< "$pids"
done

exit "$busy_count"
