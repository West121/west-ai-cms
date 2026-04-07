import { createMediaObjectInput } from "../src/media/media-object";

describe("createMediaObjectInput", () => {
  it("builds a media metadata record for an uploaded image", () => {
    const parsed = createMediaObjectInput({
      workspaceId: "ws_1",
      filename: "hero.png",
      mimeType: "image/png",
      size: 1024
    });

    expect(parsed).toMatchObject({
      workspaceId: "ws_1",
      filename: "hero.png",
      mimeType: "image/png",
      size: 1024
    });
  });
});
