import { createMemoryJobQueue } from "../src/jobs/queue";
import { processQueuedJob, runQueueWorker } from "../src/jobs/worker";

describe("createMemoryJobQueue", () => {
  it("keeps scheduled jobs hidden until they are due", async () => {
    const queue = createMemoryJobQueue();

    await queue.enqueue({
      kind: "webhook.retry",
      payload: {
        deliveryId: "delivery_1"
      },
      runAt: new Date("2026-04-07T00:00:05.000Z")
    });

    expect(await queue.claimDueJobs(new Date("2026-04-07T00:00:01.000Z"))).toEqual([]);

    const dueJobs = await queue.claimDueJobs(new Date("2026-04-07T00:00:06.000Z"));

    expect(dueJobs).toHaveLength(1);
    expect(dueJobs[0]?.kind).toBe("webhook.retry");
  });

  it("enqueues a webhook retry when delivery needs another attempt", async () => {
    const queue = createMemoryJobQueue();
    const enqueueSpy = vi.spyOn(queue, "enqueue");

    await processQueuedJob(
      {
        id: "job_1",
        kind: "webhook.deliver",
        payload: {
          webhook: {
            id: "webhook_1",
            workspaceId: "workspace_acme",
            name: "Content Published",
            eventName: "content.published",
            targetUrl: "https://example.com/webhooks/content",
            secret: "secret-token",
            isActive: true,
            createdAt: "2026-04-07T00:00:00.000Z",
            updatedAt: "2026-04-07T00:00:00.000Z"
          },
          delivery: {
            id: "delivery_1",
            workspaceId: "workspace_acme",
            webhookId: "webhook_1",
            eventName: "content.published",
            payload: {
              entryId: "entry_1"
            },
            attempt: 1,
            status: "queued",
            createdAt: "2026-04-07T00:00:00.000Z",
            updatedAt: "2026-04-07T00:00:00.000Z"
          }
        },
        status: "running",
        attempts: 1,
        maxAttempts: 4,
        runAt: "2026-04-07T00:00:00.000Z",
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      },
      {
        queue,
        fetchImpl: vi.fn(async () => new Response("server error", { status: 500 }))
      }
    );

    expect(enqueueSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "webhook.retry",
        maxAttempts: 4,
        runAt: expect.any(Date)
      })
    );

    const retryPayload = enqueueSpy.mock.calls[0]?.[0] as unknown as {
      payload: { delivery: { attempt: number } };
    };

    expect(retryPayload.payload.delivery.attempt).toBe(2);
  });

  it("fails a queued job when a handler throws", async () => {
    const controller = new AbortController();
    const queue = {
      async claimDueJobs() {
        return [
          {
            id: "job_1",
            kind: "ai.generate",
            payload: {
              workspaceId: "workspace_acme"
            },
            status: "running",
            attempts: 1,
            maxAttempts: 3,
            runAt: "2026-04-07T00:00:00.000Z",
            createdAt: "2026-04-07T00:00:00.000Z",
            updatedAt: "2026-04-07T00:00:00.000Z"
          }
        ];
      },
      async completeJob() {
        return undefined;
      },
      async failJob(jobId: string, error: string, nextRunAt?: Date) {
        controller.abort();
        return {
          id: jobId,
          error,
          nextRunAt
        };
      },
      async enqueue() {
        throw new Error("not used");
      },
      async listJobs() {
        return [];
      }
    };

    const failSpy = vi.spyOn(queue, "failJob");

    await runQueueWorker({
      queue: queue as unknown as Parameters<typeof runQueueWorker>[0]["queue"],
      handlers: {
        ai: async () => {
          throw new Error("ai failed");
        }
      },
      pollIntervalMs: 0,
      signal: controller.signal
    });

    expect(failSpy).toHaveBeenCalledWith(
      "job_1",
      "ai failed",
      expect.any(Date)
    );
  });
});
