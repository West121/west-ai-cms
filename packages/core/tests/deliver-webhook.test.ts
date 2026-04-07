import { deliverWebhook, signWebhookPayload } from "../src/webhooks/deliver-webhook";

describe("deliverWebhook", () => {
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
  });
});
