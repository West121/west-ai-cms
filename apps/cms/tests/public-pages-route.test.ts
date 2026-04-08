import { GET } from "../src/app/api/public/[workspace]/pages/[slug]/route";
import { createApiToken } from "@west-ai-cms/core/cms/service";
import { getCmsRepository } from "../src/lib/cms-backend";

describe("public pages route", () => {
  it("returns the requested published page for locale=zh-CN", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/pages/home?locale=zh-CN"),
      {
        params: Promise.resolve({ slug: "home", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { slug: string; title: string; excerpt: string; body: string };
    };

    expect(payload.data.slug).toBe("home");
    expect(payload.data.title).toBe("示例网站");
    expect(payload.data.excerpt).toBe("一个用于展示已发布页面和导航的站点示例。");
    expect(payload.data.body).toBe("这是一个展示页面、博客、导航、预览流程和 SEO 内容的中文示例站点。");
  });

  it("returns locale-specific content when locale query is provided", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/pages/home?locale=en"),
      {
        params: Promise.resolve({ slug: "home", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { slug: string; title: string; excerpt: string; body: string };
    };

    expect(payload.data.slug).toBe("home");
    expect(payload.data.title).toBe("Example Website");
    expect(payload.data.excerpt).toBe("A sample consumer site for published pages and navigation.");
    expect(payload.data.body).toBe(
      "This is a public frontend example that demonstrates pages, blog posts, navigation, and preview flows."
    );
  });

  it("rejects bearer tokens that miss the required scope", async () => {
    const token = await createApiToken(getCmsRepository(), {
      workspaceId: "workspace_acme",
      name: "Posts only",
      scopes: ["read:posts"]
    });

    const response = await GET(
      new Request("http://localhost/api/public/acme/pages/home?locale=zh-CN", {
        headers: {
          authorization: `Bearer ${token.token}`
        }
      }),
      {
        params: Promise.resolve({ slug: "home", workspace: "acme" })
      }
    );

    expect(response.status).toBe(401);
  });
});
