import { afterEach, describe, expect, it, vi } from "vitest";
import { getPreviewEntryHref } from "../src/lib/cms-client";

describe("cms client preview links", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.CMS_APP_URL;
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
});
