import { deliverWebhook, signWebhookPayload } from "../src/webhooks/deliver-webhook";

describe("deliverWebhook", () => {
  it("marks a webhook as delivered on success", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response("ok", { status: 200 });
    });

    const delivery = await deliverWebhook({
      webhook: {
        id: "webhook_1",
        workspaceId: "workspace_acme",
        name: "Content Published",
        eventName: "content.published",
        targetUrl: "https://example.com/webhooks/content",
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
      },
      fetchImpl
    });

    expect(delivery.status).toBe("delivered");
    expect(delivery.responseStatus).toBe(200);
    expect(delivery.deliveredAt).toBeDefined();
  });

  it("signs webhook payloads and schedules a retry on failure", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response("server error", { status: 500 });
    });

    const delivery = await deliverWebhook({
      webhook: {
        id: "webhook_1",
        workspaceId: "workspace_acme",
        name: "Published content",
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
      },
      fetchImpl
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const requestInit = (
      fetchImpl.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit]
    )[1];

    expect(requestInit.headers).toMatchObject({
      "content-type": "application/json",
      "x-west-ai-cms-event": "content.published",
      "x-west-ai-cms-delivery-id": "delivery_1",
      "x-west-ai-cms-signature": signWebhookPayload("secret-token", {
        entryId: "entry_1"
      })
    });
    expect(delivery.status).toBe("retrying");
    expect(delivery.nextRetryAt).toBeDefined();
    expect(delivery.responseStatus).toBe(500);
    expect(delivery.attempt).toBe(2);
  });

  it("increments the retry attempt when the fetch call throws", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });

    const delivery = await deliverWebhook({
      webhook: {
        id: "webhook_2",
        workspaceId: "workspace_acme",
        name: "Content Published",
        eventName: "content.published",
        targetUrl: "https://example.com/webhooks/content",
        isActive: true,
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      },
      delivery: {
        id: "delivery_2",
        workspaceId: "workspace_acme",
        webhookId: "webhook_2",
        eventName: "content.published",
        payload: {
          entryId: "entry_2"
        },
        attempt: 1,
        status: "queued",
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      },
      fetchImpl
    });

    expect(delivery.status).toBe("retrying");
    expect(delivery.attempt).toBe(2);
    expect(delivery.responseBody).toBe("network down");
    expect(delivery.nextRetryAt).toBeDefined();
  });

  it("marks the delivery as failed after exhausting max attempts", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response("server error", { status: 500 });
    });

    const delivery = await deliverWebhook({
      webhook: {
        id: "webhook_3",
        workspaceId: "workspace_acme",
        name: "Content Published",
        eventName: "content.published",
        targetUrl: "https://example.com/webhooks/content",
        isActive: true,
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      },
      delivery: {
        id: "delivery_3",
        workspaceId: "workspace_acme",
        webhookId: "webhook_3",
        eventName: "content.published",
        payload: {
          entryId: "entry_3"
        },
        attempt: 1,
        status: "queued",
        createdAt: "2026-04-07T00:00:00.000Z",
        updatedAt: "2026-04-07T00:00:00.000Z"
      },
      fetchImpl,
      maxAttempts: 1
    });

    expect(delivery.status).toBe("failed");
    expect(delivery.nextRetryAt).toBeUndefined();
    expect(delivery.responseStatus).toBe(500);
  });
});
