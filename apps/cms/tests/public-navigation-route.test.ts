import { GET } from "../src/app/api/public/[workspace]/navigation/[key]/route";

describe("public navigation route", () => {
  it("returns the main navigation payload", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/navigation/main"),
      {
        params: Promise.resolve({ key: "main", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { items: Array<{ href: string; label: string }> };
    };

    expect(payload.data.items).toEqual([
      { href: "/", label: "首页" },
      { href: "/blog", label: "博客" }
    ]);
  });
});
