import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { GET, POST } from "../src/app/api/admin/content-types/route";

async function buildCookie(role: "OWNER" | "VIEWER") {
  process.env.AUTH_SECRET = "content-types-test-secret";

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
    "content-types-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin content types route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/content-types?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without manage_models", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/content-types?workspaceId=workspace_acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("allows workspace owners to list and create content types", async () => {
    const cookie = await buildCookie("OWNER");

    const listResponse = await GET(
      new Request("http://localhost/api/admin/content-types?workspaceId=workspace_acme", {
        headers: {
          cookie
        }
      })
    );
    const payload = (await listResponse.json()) as { data: Array<{ slug: string }> };

    expect(listResponse.status).toBe(200);
    expect(payload.data.some((item) => item.slug === "pages")).toBe(true);

    const createResponse = await POST(
      new Request("http://localhost/api/admin/content-types", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          name: "FAQs",
          slug: "faqs",
          fields: [
            {
              name: "Question",
              slug: "question",
              type: "text"
            }
          ]
        })
      })
    );

    expect(createResponse.status).toBe(201);
  });
});
