import {
  createPreviewToken,
  verifyPreviewToken
} from "../src/publication/preview-token";

describe("preview token", () => {
  it("creates and verifies a signed token for a workspace entry", () => {
    const token = createPreviewToken(
      {
        workspaceSlug: "acme",
        entryId: "entry_123",
        now: new Date("2026-04-07T00:00:00.000Z"),
        expiresInSeconds: 300
      },
      "preview-secret"
    );

    expect(
      verifyPreviewToken(
        token,
        "preview-secret",
        new Date("2026-04-07T00:02:00.000Z")
      )
    ).toEqual({
      workspaceSlug: "acme",
      entryId: "entry_123"
    });
  });

  it("rejects tokens signed with a different secret", () => {
    const token = createPreviewToken(
      {
        workspaceSlug: "acme",
        entryId: "entry_123",
        now: new Date("2026-04-07T00:00:00.000Z"),
        expiresInSeconds: 300
      },
      "preview-secret"
    );

    expect(verifyPreviewToken(token, "other-secret")).toBeNull();
  });
});
