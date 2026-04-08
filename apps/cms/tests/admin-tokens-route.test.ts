import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { GET, POST } from "../src/app/api/admin/tokens/route";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "tokens-route-test-secret";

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
    "tokens-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin tokens route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/tokens?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without manage_tokens", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/tokens?workspaceId=workspace_acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("creates and lists API tokens", async () => {
    const cookie = await buildCookie("OWNER");

    const createResponse = await POST(
      new Request("http://localhost/api/admin/tokens", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "Preview client",
          scopes: ["read:pages", "read:posts"]
        })
      })
    );

    expect(createResponse.status).toBe(201);
    const created = (await createResponse.json()) as {
      data: { prefix: string; token?: string };
    };
    expect(created.data.prefix).toHaveLength(8);
    expect(created.data.token).toContain("wacms_");

    const listResponse = await GET(
      new Request("http://localhost/api/admin/tokens?workspaceId=workspace_acme", {
        headers: {
          cookie
        }
      })
    );

    expect(listResponse.status).toBe(200);
    const payload = (await listResponse.json()) as {
      data: Array<{ name: string; token?: string }>;
    };
    expect(payload.data.some((item) => item.name === "Preview client")).toBe(true);
    expect(payload.data.every((item) => item.token === undefined)).toBe(true);
  });
});
