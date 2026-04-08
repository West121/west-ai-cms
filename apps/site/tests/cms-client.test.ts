import { afterEach, describe, expect, it, vi } from "vitest";
import { getNavigation, getPage, getPreviewEntryHref, getPosts } from "../src/lib/cms-client";

describe("cms client preview links", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.CMS_APP_URL;
    delete process.env.CMS_DEMO_MODE;
  });

  it("requests a signed preview url from the cms app", async () => {
    process.env.CMS_APP_URL = "http://cms.local";

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(input.toString()).toBe(
        "http://cms.local/api/public/acme/entries/entry_1/preview-link"
      );

      return new Response(
        JSON.stringify({
          data: {
            previewUrl:
              "http://cms.local/api/preview/acme/entries/entry_1?token=preview-token"
          }
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      );
    });

    vi.stubGlobal("fetch", fetchMock);

    await expect(getPreviewEntryHref("acme", "entry_1")).resolves.toBe(
      "http://cms.local/api/preview/acme/entries/entry_1?token=preview-token"
    );
  });

  it("appends locale to public cms requests", async () => {
    process.env.CMS_APP_URL = "http://cms.local";
    process.env.CMS_DEMO_MODE = "false";

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      expect(url.searchParams.get("locale")).toBe("en");

      if (url.pathname.endsWith("/posts")) {
        return new Response(JSON.stringify({ data: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      }

      return new Response(
        JSON.stringify({
          data: {
            id: "page_home",
            slug: "home",
            title: "Example Website",
            excerpt: "English excerpt",
            body: "English body",
            publishedAt: "2026-04-07T00:00:00.000Z"
          }
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" }
        }
      );
    });

    vi.stubGlobal("fetch", fetchMock);

    await getPage("acme", "home", "en");
    await getNavigation("acme", "main", "en");
    await getPosts("acme", "en");

    expect(fetchMock).toHaveBeenCalled();
  });
});
