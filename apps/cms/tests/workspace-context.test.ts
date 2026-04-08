import { describe, expect, it } from "vitest";
import { resolveWorkspaceContext } from "../src/lib/workspace-context";

describe("resolveWorkspaceContext", () => {
  it("resolves membership from the authenticated session", async () => {
    const result = await resolveWorkspaceContext({
      session: {
        userId: "user_1",
        workspace: {
          id: "workspace_1",
          slug: "alpha",
          name: "Alpha"
        },
        membership: {
          userId: "user_1",
          workspaceId: "workspace_1",
          role: "EDITOR"
        }
      },
      workspaceSlug: "alpha",
      resolveWorkspaceBySlug: async (workspaceSlug) => ({
        id: "workspace_1",
        slug: workspaceSlug,
        name: "Alpha"
      })
    });

    expect(result.workspaceSlug).toBe("alpha");
    expect(result.workspace?.id).toBe("workspace_1");
    expect(result.membership?.role).toBe("EDITOR");
    expect(result.userId).toBe("user_1");
  });

  it("rejects mismatched workspace access", async () => {
    const result = await resolveWorkspaceContext({
      session: {
        userId: "user_1",
        workspace: {
          id: "workspace_1",
          slug: "alpha",
          name: "Alpha"
        },
        membership: {
          userId: "user_1",
          workspaceId: "workspace_1",
          role: "EDITOR"
        }
      },
      workspaceSlug: "beta",
      resolveWorkspaceBySlug: async (workspaceSlug) => ({
        id: "workspace_2",
        slug: workspaceSlug,
        name: "Beta"
      })
    });

    expect(result.workspace?.slug).toBe("beta");
    expect(result.membership).toBeNull();
    expect(result.userId).toBe("user_1");
  });
});
