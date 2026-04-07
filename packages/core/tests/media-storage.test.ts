import {
  createMediaAsset
} from "../src/cms/service";
import {
  createMemoryMediaStorageAdapter
} from "../src/media/storage-adapter";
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
});
