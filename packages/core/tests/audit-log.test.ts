import { buildAuditLogInput } from "../src/audit/write-audit-log";

describe("buildAuditLogInput", () => {
  it("creates a structured audit record", () => {
    expect(
      buildAuditLogInput({
        workspaceId: "ws_1",
        actorId: "user_1",
        action: "entry.publish",
        targetType: "entry",
        targetId: "entry_1"
      })
    ).toMatchObject({
      workspaceId: "ws_1",
      action: "entry.publish"
    });
  });
});
