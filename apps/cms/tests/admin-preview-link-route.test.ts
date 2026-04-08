import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import { verifyPreviewToken } from "@west-ai-cms/core/index";
import { GET } from "../src/app/api/admin/entries/[id]/preview-link/route";

async function buildCookie(role: "OWNER" | "AUTHOR" | "VIEWER") {
  process.env.AUTH_SECRET = "preview-link-test-secret";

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
    "preview-link-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin preview link route", () => {
  afterEach(() => {
    delete process.env.PREVIEW_TOKEN_SECRET;
    delete process.env.CMS_APP_URL;
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/entries/entry_123/preview-link?workspaceSlug=acme"),
      {
        params: Promise.resolve({ id: "entry_123" })
      }
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without edit_content", async () => {
    process.env.PREVIEW_TOKEN_SECRET = "preview-secret";
    process.env.CMS_APP_URL = "http://cms.local";

    const response = await GET(
      new Request("http://localhost/api/admin/entries/entry_123/preview-link?workspaceSlug=acme", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      }),
      {
        params: Promise.resolve({ id: "entry_123" })
      }
    );

    expect(response.status).toBe(403);
  });

  it("returns a signed preview url for an authorized session", async () => {
    process.env.PREVIEW_TOKEN_SECRET = "preview-secret";
    process.env.CMS_APP_URL = "http://cms.local";

    const response = await GET(
      new Request("http://localhost/api/admin/entries/entry_123/preview-link?workspaceSlug=acme", {
        headers: {
          cookie: await buildCookie("AUTHOR")
        }
      }),
      {
        params: Promise.resolve({ id: "entry_123" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { previewUrl: string };
    };

    const url = new URL(payload.data.previewUrl);

    expect(url.origin).toBe("http://cms.local");
    expect(url.pathname).toBe("/api/preview/acme/entries/entry_123");

    const token = url.searchParams.get("token");

    expect(token).not.toBeNull();
    expect(verifyPreviewToken(token ?? "", "preview-secret")).toEqual({
      workspaceSlug: "acme",
      entryId: "entry_123"
    });
  });
});
