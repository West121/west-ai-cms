import { GET } from "../src/app/api/public/[workspace]/posts/route";
import { createApiToken } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../src/lib/cms-backend";

describe("public posts route", () => {
  it("returns 200 for published posts when locale=zh-CN", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/posts?locale=zh-CN"),
      {
        params: Promise.resolve({ workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: Array<{ slug: string; title: string; excerpt: string }>;
    };

    expect(payload.data[0]?.slug).toBe("hello-world");
    expect(payload.data[0]?.title).toBe("你好，世界");
    expect(payload.data[0]?.excerpt).toBe("这是一篇由 west-ai-cms 交付层提供的示例文章。");
  });

  it("returns 200 for published posts when locale=en", async () => {
    const response = await GET(new Request("http://localhost/api/public/acme/posts?locale=en"), {
      params: Promise.resolve({ workspace: "acme" })
    });

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: Array<{ slug: string; title: string; excerpt: string }>;
    };

    expect(payload.data[0]?.slug).toBe("hello-world");
    expect(payload.data[0]?.title).toBe("Hello world");
    expect(payload.data[0]?.excerpt).toBe(
      "A placeholder post served by the west-ai-cms delivery layer."
    );
  });

  it("rejects invalid bearer tokens", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/posts?locale=zh-CN", {
        headers: {
          authorization: "Bearer invalid-token"
        }
      }),
      {
        params: Promise.resolve({ workspace: "acme" })
      }
    );

    expect(response.status).toBe(401);
  });

  it("accepts valid bearer tokens with matching scope", async () => {
    const token = await createApiToken(getCmsRepository(), {
      workspaceId: "workspace_acme",
      name: "Posts reader",
      scopes: ["read:posts"]
    });

    const response = await GET(
      new Request("http://localhost/api/public/acme/posts?locale=zh-CN", {
        headers: {
          authorization: `Bearer ${token.token}`
        }
      }),
      {
        params: Promise.resolve({ workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);
  });
});
