import { GET } from "../src/app/api/public/[workspace]/navigation/[key]/route";

describe("public navigation route", () => {
  it("returns the main navigation payload for locale=zh-CN", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/navigation/main?locale=zh-CN"),
      {
        params: Promise.resolve({ key: "main", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { label: string; items: Array<{ href: string; label: string }> };
    };

    expect(payload.data.label).toBe("主导航");
    expect(payload.data.items).toEqual([
      { href: "/", label: "首页" },
      { href: "/blog", label: "博客" }
    ]);
  });

  it("returns locale-specific navigation when locale query is provided", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/navigation/main?locale=en"),
      {
        params: Promise.resolve({ key: "main", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { label: string; items: Array<{ href: string; label: string }> };
    };

    expect(payload.data.label).toBe("Primary navigation");
    expect(payload.data.items).toEqual([
      { href: "/", label: "Home" },
      { href: "/blog", label: "Blog" }
    ]);
  });
});
