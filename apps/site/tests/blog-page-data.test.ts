import { afterEach, expect, it, vi } from "vitest";
import { getPosts } from "../src/lib/cms-client";

describe("cms client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.CMS_APP_URL;
  });

  it("默认返回中文文章 fallback", async () => {
    const result = await getPosts("acme", "zh-CN");
    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.title).toBe("你好，世界");
  });

  it("fetches localized posts from cms when configured", async () => {
    process.env.CMS_APP_URL = "http://cms.local";

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      expect(url.pathname).toBe("/api/public/acme/posts");
      expect(url.searchParams.get("locale")).toBe("en");

      return new Response(
        JSON.stringify({
          data: [
            {
              id: "post_hello_world",
              slug: "hello-world",
              title: "Hello world",
              excerpt: "Localized excerpt",
              publishedAt: "2026-04-07T00:00:00.000Z"
            }
          ]
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }
      );
    });

    vi.stubGlobal("fetch", fetchMock);

    const result = await getPosts("acme", "en");

    expect(result[0]?.title).toBe("Hello world");
  });
});
