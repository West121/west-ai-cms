#!/usr/bin/env node

import {
  createConfiguredJobQueue,
  createInMemoryCmsRepository,
  createPrismaCmsRepository,
  runQueueWorker
} from "../packages/core/dist/src/index.js";
import { createDefaultAiProvider } from "../packages/ai/dist/src/index.js";

function createRepository() {
  return process.env.DATABASE_URL
    ? createPrismaCmsRepository()
    : createInMemoryCmsRepository(true);
}

function isWebhookDeliveryPayload(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string"
  );
}

async function main() {
  const queue = createConfiguredJobQueue();
  const repository = createRepository();
  const aiProvider = createDefaultAiProvider();
  const controller = new AbortController();

  const stop = () => controller.abort();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  console.log("[worker] 队列消费已启动");

  try {
    await runQueueWorker({
      queue,
      signal: controller.signal,
      pollIntervalMs: 500,
      handlers: {
        persistWebhookDelivery: async (payload) => {
          if (!isWebhookDeliveryPayload(payload)) {
            return;
          }

          await repository.updateWebhookDelivery({
            id: payload.id,
            attempt: payload.attempt,
            status: payload.status,
            responseStatus: payload.responseStatus,
            responseBody: payload.responseBody,
            nextRetryAt: payload.nextRetryAt,
            deliveredAt: payload.deliveredAt
          });
        },
        ai: async (payload) => {
          console.log(
            `[worker] 收到 AI 任务，当前 provider=${aiProvider.name}，暂未接入异步生成器`,
            payload
          );
        }
      }
    });
  } catch (error) {
    if (controller.signal.aborted) {
      console.log("[worker] 已停止");
      return;
    }

    console.error("[worker] 退出", error);
    process.exitCode = 1;
  }
}

await main();
