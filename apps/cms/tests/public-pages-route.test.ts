import { GET } from "../src/app/api/public/[workspace]/pages/[slug]/route";

describe("public pages route", () => {
  it("returns the requested published page", async () => {
    const response = await GET(
      new Request("http://localhost/api/public/acme/pages/home"),
      {
        params: Promise.resolve({ slug: "home", workspace: "acme" })
      }
    );

    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      data: { slug: string; title: string };
    };

    expect(payload.data.slug).toBe("home");
    expect(payload.data.title).toBe("示例网站");
  });
});
