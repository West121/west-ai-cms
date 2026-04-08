import { deliverWebhook } from "../webhooks/deliver-webhook";
import { getNextRetryDelayMs } from "../webhooks/retry-policy";
import type { JobQueue, QueueJobRecord } from "./queue";

export type QueueWorkerHandlers = {
  ai?: (payload: Record<string, unknown>) => Promise<unknown>;
  persistWebhookDelivery?: (payload: unknown) => Promise<void>;
};

export type QueueWorkerOptions = {
  queue: JobQueue;
  handlers?: QueueWorkerHandlers;
  batchSize?: number;
  pollIntervalMs?: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
};

async function sleep(ms: number, signal?: AbortSignal) {
  if (ms <= 0) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        reject(new Error("Aborted"));
      },
      { once: true }
    );
  });
}

async function processWebhookJob(
  job: QueueJobRecord,
  options: QueueWorkerOptions
) {
  const payload = job.payload as {
    webhook?: Parameters<typeof deliverWebhook>[0]["webhook"];
    delivery?: Parameters<typeof deliverWebhook>[0]["delivery"];
  };

  if (!payload.webhook || !payload.delivery) {
    throw new Error("Webhook job is missing webhook or delivery payload");
  }

  const result = await deliverWebhook({
    webhook: payload.webhook,
    delivery: payload.delivery,
    maxAttempts: job.maxAttempts,
    fetchImpl: options.fetchImpl
  });

  if (options.handlers?.persistWebhookDelivery) {
    await options.handlers.persistWebhookDelivery(result);
  }

  if (result.status === "retrying" && result.nextRetryAt) {
    await options.queue.enqueue({
      kind: "webhook.retry",
      payload: {
        webhook: payload.webhook,
        delivery: {
          ...payload.delivery,
          attempt: result.attempt,
          nextRetryAt: result.nextRetryAt
        }
      },
      runAt: new Date(result.nextRetryAt),
      maxAttempts: job.maxAttempts
    });
  }
}

export async function processQueuedJob(job: QueueJobRecord, options: QueueWorkerOptions) {
  if (job.kind === "webhook.deliver" || job.kind === "webhook.retry") {
    return processWebhookJob(job, options);
  }

  if (job.kind === "ai.generate") {
    await options.handlers?.ai?.(job.payload);
    return;
  }

  throw new Error(`Unsupported queue job kind: ${job.kind}`);
}

export async function runQueueWorker(options: QueueWorkerOptions) {
  const batchSize = options.batchSize ?? 10;
  const pollIntervalMs = options.pollIntervalMs ?? 250;

  while (!options.signal?.aborted) {
    const dueJobs = await options.queue.claimDueJobs(new Date(), batchSize);

    if (dueJobs.length === 0) {
      await sleep(pollIntervalMs, options.signal);
      continue;
    }

    for (const job of dueJobs) {
      try {
        await processQueuedJob(job, options);
        await options.queue.completeJob(job.id);
      } catch (error) {
        const nextRunAt =
          job.attempts < job.maxAttempts
            ? new Date(Date.now() + getNextRetryDelayMs(job.attempts))
            : undefined;
        await options.queue.failJob(
          job.id,
          error instanceof Error ? error.message : "Job processing failed",
          nextRunAt
        );
      }
    }
  }
}
