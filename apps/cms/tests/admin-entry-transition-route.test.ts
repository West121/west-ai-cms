import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { PATCH, POST } from "../src/app/api/admin/entries/route";

async function buildCookie() {
  process.env.AUTH_SECRET = "entry-transition-test-secret";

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
        role: "OWNER"
      }
    },
    "entry-transition-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin entry transition route", () => {
  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("updates and transitions an entry through review and publish", async () => {
    const cookie = await buildCookie();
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
          title: "Workflow entry",
          slug: "workflow-entry",
          values: {
            body: "Draft body"
          }
        })
      })
    );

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
          title: "Workflow entry updated",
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
  });

  it("accepts rollback transitions after publication", async () => {
    const cookie = await buildCookie();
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
          title: "Rollback entry",
          slug: "rollback-entry",
          values: {
            body: "Draft body"
          }
        })
      })
    );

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
          title: "Rollback entry updated",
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

    const rollbackResponse = await PATCH(
      new Request("http://localhost/api/admin/entries", {
        method: "PATCH",
        headers: {
          cookie,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId: "workspace_acme",
          entryId: created.data.id,
          action: "rollback"
        })
      })
    );

    expect(rollbackResponse.status).toBe(200);
  });
});
