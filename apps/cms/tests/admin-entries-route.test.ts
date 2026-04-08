import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { GET, POST, PATCH } from "../src/app/api/admin/entries/route";

async function buildCookie(role: "OWNER" | "EDITOR" | "VIEWER") {
  process.env.AUTH_SECRET = "entries-test-secret";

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
    "entries-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin entries route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/entries?workspaceId=workspace_acme")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without edit_content", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/entries", {
        method: "POST",
        headers: {
          cookie: await buildCookie("VIEWER"),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          contentTypeSlug: "posts",
          title: "Hello world",
          values: {
            body: "First post"
          }
        })
      })
    );

    expect(response.status).toBe(403);
  });

  it("allows workspace editors to list, create, update, and transition entries", async () => {
    const cookie = await buildCookie("EDITOR");

    const listResponse = await GET(
      new Request("http://localhost/api/admin/entries?workspaceId=workspace_acme", {
        headers: { cookie }
      })
    );
    expect(listResponse.status).toBe(200);

    const createResponse = await POST(
      new Request("http://localhost/api/admin/entries", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          contentTypeSlug: "posts",
          title: "Hello world",
          slug: "hello-world",
          values: {
            body: "First post"
          }
        })
      })
    );
    expect(createResponse.status).toBe(201);

    const created = (await createResponse.json()) as { data: { id: string } };

    const updateResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          title: "Hello world updated",
          values: {
            body: "Updated body"
          }
        })
      })
    );
    expect(updateResponse.status).toBe(200);

    const reviewResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "submit_review"
        })
      })
    );
    expect(reviewResponse.status).toBe(200);
  });

  it("returns revision history for published entries", async () => {
    const cookie = await buildCookie("EDITOR");

    const createResponse = await POST(
      new Request("http://localhost/api/admin/entries", {
        method: "POST",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          contentTypeSlug: "posts",
          title: "History entry",
          slug: "history-entry",
          values: {
            body: "First revision"
          }
        })
      })
    );
    expect(createResponse.status).toBe(201);

    const created = (await createResponse.json()) as { data: { id: string } };

    const updateResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          title: "History entry updated",
          values: {
            body: "Second revision"
          }
        })
      })
    );
    expect(updateResponse.status).toBe(200);

    const reviewResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "submit_review"
        })
      })
    );
    expect(reviewResponse.status).toBe(200);

    const approveResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "approve"
        })
      })
    );
    expect(approveResponse.status).toBe(200);

    const publishResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "publish"
        })
      })
    );
    expect(publishResponse.status).toBe(200);

    const listResponse = await GET(
      new Request("http://localhost/api/admin/entries?workspaceId=workspace_acme", {
        headers: { cookie }
      })
    );

    expect(listResponse.status).toBe(200);

    const payload = (await listResponse.json()) as {
      data: Array<{
        id: string;
        revisions?: Array<{ revisionNumber: number; state: string }>;
      }>;
    };

    const entry = payload.data.find((item) => item.id === created.data.id);
    expect(entry?.revisions?.length).toBeGreaterThan(1);
    expect(entry?.revisions?.map((revision) => revision.revisionNumber)).toContain(1);
    expect(entry?.revisions?.map((revision) => revision.revisionNumber)).toContain(2);
  });
});
