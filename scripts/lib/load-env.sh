#!/usr/bin/env bash

resolve_env_file() {
  local requested_file="${1:-}"
  local fallback_file="${2:-}"

  if [[ -n "$requested_file" && -f "$requested_file" ]]; then
    printf '%s\n' "$requested_file"
    return 0
  fi

  if [[ -n "$fallback_file" && -f "$fallback_file" ]]; then
    printf '%s\n' "$fallback_file"
    return 0
  fi

  return 1
}

load_env_defaults() {
  local env_file="${1:-}"
  local line=""
  local key=""
  local value=""

  if [[ -z "$env_file" || ! -f "$env_file" ]]; then
    return 0
  fi

  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" =~ ^[[:space:]]*$ ]] && continue
    [[ "$line" != *=* ]] && continue

    key="${line%%=*}"
    value="${line#*=}"
    key="${key#"${key%%[![:space:]]*}"}"
    key="${key%"${key##*[![:space:]]}"}"

    if [[ -z "$key" || -n "${!key+x}" ]]; then
      continue
    fi

    eval "export ${key}=${value}"
  done < "$env_file"
}
