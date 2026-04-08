import {
  createMediaAsset
} from "../src/cms/service";
import {
  createMemoryMediaStorageAdapter
} from "../src/media/storage-adapter";
import { createS3StorageAdapter } from "../src/media/s3-storage";
import { createInMemoryCmsRepository } from "../src/cms/memory-repository";

describe("media storage", () => {
  it("uploads a file through the configured storage adapter", async () => {
    const repository = createInMemoryCmsRepository(false);
    const storage = createMemoryMediaStorageAdapter({
      publicBaseUrl: "http://localhost/media"
    });

    const file = new File(["hero-bytes"], "hero.png", {
      type: "image/png"
    });

    const asset = await createMediaAsset(repository, storage, {
      workspaceId: "workspace_acme",
      file,
      title: "Hero image",
      altText: "Landing page hero"
    });

    expect(asset.filename).toBe("hero.png");
    expect(asset.storageKey).toContain("workspace_acme");
    expect(asset.url).toContain("http://localhost/media/workspace_acme/");
    expect(asset.url).toContain("hero.png");
  });

  it("uploads through the S3 adapter metadata path", async () => {
    const fetchImpl = vi.fn(async () => new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchImpl);

    const storage = createS3StorageAdapter({
      endpoint: "http://localhost:9000",
      bucket: "media",
      accessKeyId: "access-key",
      secretAccessKey: "secret-key",
      region: "us-east-1",
      publicBaseUrl: "http://localhost:9000/media-public"
    });

    const file = new File(["hero-bytes"], "hero image.png", {
      type: "image/png"
    });

    const result = await storage.upload({
      workspaceId: "workspace_acme",
      filename: "hero image.png",
      mimeType: "image/png",
      size: 10,
      file
    });

    expect(result.storageKey).toMatch(
      /^workspace_acme\/[a-f0-9-]+-hero-image\.png$/
    );
    expect(result.url).toMatch(
      /^http:\/\/localhost:9000\/media-public\/workspace_acme\/[a-f0-9-]+-hero-image\.png$/
    );
    expect(fetchImpl).toHaveBeenCalledWith(
      expect.stringMatching(
        /^http:\/\/localhost:9000\/media\/workspace_acme\/[a-f0-9-]+-hero-image\.png$/
      ),
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          "content-type": "image/png",
          Authorization: expect.any(String)
        })
      })
    );

    vi.unstubAllGlobals();
  });
});
