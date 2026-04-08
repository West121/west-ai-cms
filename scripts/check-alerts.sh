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
WORKSPACE_ID="${CMS_DEMO_WORKSPACE_ID:-workspace_acme}"
WORKSPACE_SLUG="${CMS_DEMO_WORKSPACE_SLUG:-acme}"
OPS_METRICS_TOKEN="${OPS_METRICS_TOKEN:-}"
ALERT_MAX_FAILED_JOBS="${ALERT_MAX_FAILED_JOBS:-1}"
ALERT_MAX_QUEUED_JOBS="${ALERT_MAX_QUEUED_JOBS:-50}"
ALERT_MAX_FAILED_WEBHOOKS="${ALERT_MAX_FAILED_WEBHOOKS:-1}"
NODE_BIN="${NODE_BIN:-}"

if [[ -z "$NODE_BIN" ]]; then
  if command -v node >/dev/null 2>&1; then
    NODE_BIN="$(command -v node)"
  elif [[ -x "/opt/homebrew/bin/node" ]]; then
    NODE_BIN="/opt/homebrew/bin/node"
  elif [[ -x "/usr/local/bin/node" ]]; then
    NODE_BIN="/usr/local/bin/node"
  else
    echo "未找到 node 可执行文件，请通过 NODE_BIN 指定绝对路径" >&2
    exit 1
  fi
fi

check_ready() {
  local url="$1"
  local label="$2"

  echo "检查 ${label} ready: ${url}"
  curl -fsS "$url" >/dev/null
}

check_ready "$CMS_URL/api/ready" "CMS"
check_ready "$SITE_URL/api/ready" "Site"

METRICS_URL="${CMS_URL}/api/metrics?workspaceId=${WORKSPACE_ID}&workspaceSlug=${WORKSPACE_SLUG}"
AUTH_HEADER=()
if [[ -n "$OPS_METRICS_TOKEN" ]]; then
  AUTH_HEADER=(-H "Authorization: Bearer ${OPS_METRICS_TOKEN}")
fi

echo "检查 CMS metrics: ${METRICS_URL}"
METRICS_PAYLOAD="$(curl -fsS "${AUTH_HEADER[@]}" "$METRICS_URL")"

"$NODE_BIN" -e '
const payload = JSON.parse(process.argv[1]);
const maxFailedJobs = Number(process.argv[2]);
const maxQueuedJobs = Number(process.argv[3]);
const maxFailedWebhooks = Number(process.argv[4]);
const metrics = payload.data;

if (!metrics) {
  console.error("metrics payload missing data");
  process.exit(1);
}

const failedJobs = metrics.queue.byStatus.failed ?? 0;
const queuedJobs = metrics.queue.byStatus.queued ?? 0;
const failedWebhooks = metrics.webhookDeliveries.byStatus.failed ?? 0;
const retryingWebhooks = metrics.webhookDeliveries.byStatus.retrying ?? 0;

if (failedJobs > maxFailedJobs) {
  console.error(`failed jobs threshold exceeded: ${failedJobs} > ${maxFailedJobs}`);
  process.exit(1);
}

if (queuedJobs > maxQueuedJobs) {
  console.error(`queued jobs threshold exceeded: ${queuedJobs} > ${maxQueuedJobs}`);
  process.exit(1);
}

if (failedWebhooks + retryingWebhooks > maxFailedWebhooks) {
  console.error(`webhook failure threshold exceeded: ${failedWebhooks + retryingWebhooks} > ${maxFailedWebhooks}`);
  process.exit(1);
}

console.log(JSON.stringify({
  queue: metrics.queue,
  webhookDeliveries: metrics.webhookDeliveries,
  content: metrics.content
}, null, 2));
' "$METRICS_PAYLOAD" "$ALERT_MAX_FAILED_JOBS" "$ALERT_MAX_QUEUED_JOBS" "$ALERT_MAX_FAILED_WEBHOOKS"
