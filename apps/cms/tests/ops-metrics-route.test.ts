import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createContentType,
  createEntry,
  createInMemoryCmsRepository,
  createMemoryJobQueue
} from "@west-ai-cms/core/index";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";

const repository = createInMemoryCmsRepository(false);
const queue = createMemoryJobQueue();

vi.mock("../src/lib/cms-backend", () => ({
  getCmsRepository: () => repository,
  getJobQueue: () => queue
}));

import { GET } from "../src/app/api/metrics/route";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "metrics-route-test-secret";

  const cookie = await createWorkspaceSessionCookie(
    {
      userId: "user_admin",
      workspace: {
        id: "workspace_acme",
        slug: "acme",
        name: "Acme Publishing"
      },
      membership: {
        userId: "user_admin",
        workspaceId: "workspace_acme",
        role
      }
    },
    "metrics-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("ops metrics route", () => {
  beforeEach(async () => {
    repository.state.contentTypes.length = 0;
    repository.state.entries.length = 0;
    repository.state.mediaAssets.length = 0;
    repository.state.apiTokens.length = 0;
    repository.state.webhooks.length = 0;
    repository.state.webhookDeliveries.length = 0;
    repository.state.aiGenerations.length = 0;
    repository.state.auditLogs.length = 0;

    const jobs = await queue.listJobs();
    for (const job of jobs) {
      await queue.completeJob(job.id);
    }

    await createContentType(repository, {
      workspaceId: "workspace_acme",
      name: "Posts",
      slug: "posts",
      supportsDraftPublish: true,
      isSystem: false,
      fields: [{ name: "Body", slug: "body", type: "rich_text" }]
    });

    await createEntry(repository, {
      workspaceId: "workspace_acme",
      contentTypeSlug: "posts",
      slug: "ops-entry",
      title: "Ops entry",
      values: { body: "observability" }
    });

    await repository.createMediaAsset({
      workspaceId: "workspace_acme",
      filename: "ops.png",
      storageKey: "workspace_acme/ops.png",
      url: "http://localhost/media/ops.png",
      mimeType: "image/png",
      size: 128,
      title: "Ops asset"
    });

    const webhook = await repository.createWebhook({
      workspaceId: "workspace_acme",
      name: "Deploy hook",
      eventName: "entry.published",
      targetUrl: "https://example.com/hook",
      isActive: true
    });

    await repository.createWebhookDelivery({
      workspaceId: "workspace_acme",
      webhookId: webhook.id,
      eventName: "entry.published",
      payload: { entryId: "entry_1" },
      attempt: 1,
      status: "failed"
    });

    await repository.createAiGeneration({
      workspaceId: "workspace_acme",
      kind: "draft",
      provider: "mock",
      accepted: false
    });

    await queue.enqueue({
      kind: "webhook.deliver",
      payload: { sample: true }
    });
  });

  afterEach(() => {
    delete process.env.AUTH_SECRET;
    delete process.env.OPS_METRICS_TOKEN;
  });

  it("rejects anonymous access without a metrics token", async () => {
    const response = await GET(
      new Request("http://localhost/api/metrics?workspaceId=workspace_acme&workspaceSlug=acme")
    );

    expect(response.status).toBe(401);
  });

  it("supports admin session access", async () => {
    const response = await GET(
      new Request("http://localhost/api/metrics?workspaceId=workspace_acme&workspaceSlug=acme", {
        headers: {
          cookie: await buildCookie("OWNER")
        }
      })
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      data: {
        content: { entries: number; mediaAssets: number };
        queue: { total: number };
        webhookDeliveries: { byStatus: Record<string, number> };
      };
      meta: { accessMode: string };
    };

    expect(payload.meta.accessMode).toBe("session");
    expect(payload.data.content.entries).toBeGreaterThan(0);
    expect(payload.data.content.mediaAssets).toBeGreaterThan(0);
    expect(payload.data.queue.total).toBeGreaterThan(0);
    expect(payload.data.webhookDeliveries.byStatus.failed).toBe(1);
  });

  it("supports ops token access", async () => {
    process.env.OPS_METRICS_TOKEN = "ops-secret";

    const response = await GET(
      new Request("http://localhost/api/metrics?workspaceId=workspace_acme&workspaceSlug=acme", {
        headers: {
          authorization: "Bearer ops-secret"
        }
      })
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as { meta: { accessMode: string } };
    expect(payload.meta.accessMode).toBe("token");
  });
});
