import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWorkspaceSessionCookie, workspaceSessionCookieName } from "../../../packages/auth/src/session";
import {
  createContentType,
  createEntry,
  createInMemoryCmsRepository
} from "@west-ai-cms/core/index";

const repository = createInMemoryCmsRepository(false);

vi.mock("../src/lib/cms-backend", () => ({
  getCmsRepository: () => repository
}));

import { GET } from "../src/app/api/admin/search/route";

async function buildCookie(role: "OWNER" | "EDITOR" | "VIEWER") {
  process.env.AUTH_SECRET = "search-route-test-secret";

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
    "search-route-test-secret"
  );

  return `${workspaceSessionCookieName}=${cookie}`;
}

describe("admin search route", () => {
  beforeEach(async () => {
    repository.state.contentTypes.length = 0;
    repository.state.entries.length = 0;
    repository.state.mediaAssets.length = 0;

    await createContentType(repository, {
      workspaceId: "workspace_acme",
      name: "Posts",
      slug: "posts",
      supportsDraftPublish: true,
      isSystem: false,
      fields: [
        {
          name: "Body",
          slug: "body",
          type: "rich_text"
        }
      ]
    });

    await createEntry(repository, {
      workspaceId: "workspace_acme",
      contentTypeSlug: "posts",
      slug: "searchable-entry",
      title: "Searchable entry",
      values: {
        body: "This entry mentions alpha search terms."
      }
    });

    await repository.createMediaAsset({
      workspaceId: "workspace_acme",
      filename: "search-banner.png",
      storageKey: "workspace_acme/search-banner.png",
      url: "http://localhost/media/workspace_acme/search-banner.png",
      mimeType: "image/png",
      size: 2048,
      title: "Search banner",
      altText: "Alpha search hero"
    });
  });

  afterEach(() => {
    delete process.env.AUTH_SECRET;
  });

  it("rejects anonymous requests", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/search?workspaceId=workspace_acme&q=search")
    );

    expect(response.status).toBe(401);
  });

  it("rejects sessions without edit_content", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/search?workspaceId=workspace_acme&q=search", {
        headers: {
          cookie: await buildCookie("VIEWER")
        }
      })
    );

    expect(response.status).toBe(403);
  });

  it("returns mixed entry and media search results for authorized users", async () => {
    const response = await GET(
      new Request("http://localhost/api/admin/search?workspaceId=workspace_acme&q=search", {
        headers: {
          cookie: await buildCookie("EDITOR")
        }
      })
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: Array<{
        type: "entry" | "media";
        title: string;
        description?: string;
      }>;
    };

    expect(payload.data.map((item) => item.type)).toEqual(
      expect.arrayContaining(["entry", "media"])
    );
    expect(payload.data.some((item) => item.title === "Searchable entry")).toBe(true);
    expect(payload.data.some((item) => item.title === "Search banner")).toBe(true);
  });
});
