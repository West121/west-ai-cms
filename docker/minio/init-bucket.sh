#!/bin/sh

set -eu

alias_name="west-ai-cms-local"
bucket_name="${S3_BUCKET:-west-ai-cms-media}"
minio_root_user="${MINIO_ROOT_USER:-west-ai-cms}"
minio_root_password="${MINIO_ROOT_PASSWORD:-west-ai-cms-secret}"
endpoint="${MINIO_ENDPOINT:-http://minio:9000}"

printf '正在等待 MinIO 就绪...\n'
until mc alias set "$alias_name" "$endpoint" "$minio_root_user" "$minio_root_password" >/dev/null 2>&1; do
  sleep 2
done

printf '创建存储桶: %s\n' "$bucket_name"
mc mb --ignore-existing "$alias_name/$bucket_name" >/dev/null

printf '设置公开下载策略: %s\n' "$bucket_name"
mc anonymous set download "$alias_name/$bucket_name" >/dev/null

printf 'MinIO 初始化完成。\n'
