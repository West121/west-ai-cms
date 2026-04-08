import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { GET, POST } from "../src/app/api/admin/webhooks/route";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "webhooks-route-test-secret";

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
    "webhooks-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin webhooks route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/webhooks?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without manage_webhooks", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/webhooks?workspaceId=workspace_acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("creates and lists webhook endpoints", async () => {
    const cookie = await buildCookie("OWNER");
    const createResponse = await POST(
      new Request("http://localhost/api/admin/webhooks", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "Content Published",
          eventName: "content.published",
          targetUrl: "https://example.com/webhooks/content"
        })
      })
    );

    expect(createResponse.status).toBe(201);

    const listResponse = await GET(
      new Request("http://localhost/api/admin/webhooks?workspaceId=workspace_acme", {
        headers: {
          cookie
        }
      })
    );
    const payload = (await listResponse.json()) as {
      data: Array<{ eventName: string }>;
      deliveries?: Array<{ status: string }>;
    };

    expect(listResponse.status).toBe(200);
    expect(payload.data.some((item) => item.eventName === "content.published")).toBe(true);
    expect(Array.isArray(payload.deliveries)).toBe(true);
  });

  it("queues delivery jobs without delaying the first attempt", async () => {
    const cookie = await buildCookie("OWNER");
    const createResponse = await POST(
      new Request("http://localhost/api/admin/webhooks", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "Queued delivery",
          eventName: "content.published",
          targetUrl: "https://example.com/webhooks/content"
        })
      })
    );

    expect(createResponse.status).toBe(201);
    const created = (await createResponse.json()) as {
      data: { id: string };
    };

    const response = await POST(
      new Request("http://localhost/api/admin/webhooks", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          webhookId: created.data.id,
          eventName: "content.published",
          payload: {
            entryId: "entry_1"
          }
        })
      })
    );

    expect(response.status).toBe(201);

    const payload = (await response.json()) as {
      data: { status: string; nextRetryAt?: string };
    };

    expect(payload.data.status).toBe("queued");
    expect(payload.data.nextRetryAt).toBeUndefined();
  });
});
