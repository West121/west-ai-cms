import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("WebhooksManager", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("renders endpoints and recent deliveries", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            id: "wh_1",
            name: "Content published",
            eventName: "content.published",
            targetUrl: "https://example.com/webhook",
            isActive: true
          }
        ],
        deliveries: [
          {
            id: "delivery_1",
            webhookId: "wh_1",
            eventName: "content.published",
            status: "delivered",
            responseStatus: 200,
            deliveredAt: "2026-04-08T00:00:00.000Z",
            createdAt: "2026-04-08T00:00:00.000Z"
          }
        ]
      })
    );

    vi.stubGlobal("fetch", fetchMock);

    const { WebhooksManager } = await import(
      "../src/components/integrations/webhooks-manager"
    );

    render(<WebhooksManager workspaceId="workspace_acme" />);

    expect(await screen.findByRole("heading", { name: "Webhook" })).toBeInTheDocument();
    expect(await screen.findByText("Content published")).toBeInTheDocument();
    expect(screen.getByText("delivered · 200")).toBeInTheDocument();
  });
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json"
    }
  });
}
