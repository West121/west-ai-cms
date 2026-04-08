import type { CmsRepository, JobQueue, QueueJobKind, QueueJobStatus } from "@west-ai-cms/core/index";

export type OpsMetricsSnapshot = {
  service: "cms";
  workspaceId: string;
  workspaceSlug: string;
  timestamp: string;
  content: {
    contentTypes: number;
    entries: number;
    mediaAssets: number;
    apiTokens: number;
    webhooks: number;
    webhookDeliveries: number;
    aiGenerations: number;
  };
  webhookDeliveries: {
    byStatus: Record<string, number>;
    latestFailureAt?: string;
  };
  queue: {
    total: number;
    byStatus: Record<QueueJobStatus, number>;
    byKind: Record<QueueJobKind, number>;
    latestFailureAt?: string;
  };
};

function summarizeStatuses(records: Array<{ status: string; updatedAt: string }>) {
  const byStatus: Record<string, number> = {};
  let latestFailureAt: string | undefined;

  for (const record of records) {
    byStatus[record.status] = (byStatus[record.status] ?? 0) + 1;

    if (
      (record.status === "failed" || record.status === "retrying") &&
      (!latestFailureAt || new Date(record.updatedAt) > new Date(latestFailureAt))
    ) {
      latestFailureAt = record.updatedAt;
    }
  }

  return { byStatus, latestFailureAt };
}

export async function collectOpsMetrics(input: {
  repository: CmsRepository;
  queue: JobQueue;
  workspaceId: string;
  workspaceSlug: string;
}): Promise<OpsMetricsSnapshot> {
  const [
    contentTypes,
    entries,
    mediaAssets,
    apiTokens,
    webhooks,
    webhookDeliveries,
    aiGenerations,
    jobs
  ] = await Promise.all([
    input.repository.listContentTypes(input.workspaceId),
    input.repository.listEntries(input.workspaceId),
    input.repository.listMediaAssets(input.workspaceId),
    input.repository.listApiTokens(input.workspaceId),
    input.repository.listWebhooks(input.workspaceId),
    input.repository.listWebhookDeliveries(input.workspaceId),
    input.repository.listAiGenerations(input.workspaceId),
    input.queue.listJobs()
  ]);

  const byStatus: Record<QueueJobStatus, number> = {
    queued: 0,
    running: 0,
    succeeded: 0,
    failed: 0
  };
  const byKind: Record<QueueJobKind, number> = {
    "webhook.deliver": 0,
    "webhook.retry": 0,
    "ai.generate": 0
  };
  let latestQueueFailureAt: string | undefined;

  for (const job of jobs) {
    byStatus[job.status] += 1;
    byKind[job.kind] += 1;

    if (
      job.status === "failed" &&
      (!latestQueueFailureAt || new Date(job.updatedAt) > new Date(latestQueueFailureAt))
    ) {
      latestQueueFailureAt = job.updatedAt;
    }
  }

  const deliverySummary = summarizeStatuses(
    webhookDeliveries.map((delivery) => ({
      status: delivery.status,
      updatedAt: delivery.updatedAt
    }))
  );

  return {
    service: "cms",
    workspaceId: input.workspaceId,
    workspaceSlug: input.workspaceSlug,
    timestamp: new Date().toISOString(),
    content: {
      contentTypes: contentTypes.length,
      entries: entries.length,
      mediaAssets: mediaAssets.length,
      apiTokens: apiTokens.length,
      webhooks: webhooks.length,
      webhookDeliveries: webhookDeliveries.length,
      aiGenerations: aiGenerations.length
    },
    webhookDeliveries: deliverySummary,
    queue: {
      total: jobs.length,
      byStatus,
      byKind,
      latestFailureAt: latestQueueFailureAt
    }
  };
}
