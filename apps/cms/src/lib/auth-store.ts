import {
  createWorkspaceSession,
  type WorkspaceSession
} from "../../../../packages/auth/src/session";
import { db } from "../../../../packages/db/src/index";

function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function isDemoModeEnabled() {
  return process.env.CMS_DEMO_MODE === "true";
}

function getDemoSession(input: {
  email: string;
  workspaceSlug: string;
}): WorkspaceSession | null {
  if (!isDemoModeEnabled()) {
    return null;
  }

  const demoEmail = process.env.CMS_DEMO_EMAIL?.trim().toLowerCase() || "admin@acme.test";
  const demoWorkspaceSlug = process.env.CMS_DEMO_WORKSPACE_SLUG?.trim().toLowerCase() || "acme";
  const demoWorkspaceId = process.env.CMS_DEMO_WORKSPACE_ID?.trim() || "workspace_acme";
  const demoWorkspaceName = process.env.CMS_DEMO_WORKSPACE_NAME?.trim() || "Acme Publishing";
  const demoUserId = process.env.CMS_DEMO_USER_ID?.trim() || "user_admin";

  if (
    input.email.trim().toLowerCase() !== demoEmail ||
    input.workspaceSlug.trim().toLowerCase() !== demoWorkspaceSlug
  ) {
    return null;
  }

  return createWorkspaceSession({
    userId: demoUserId,
    workspace: {
      id: demoWorkspaceId,
      slug: demoWorkspaceSlug,
      name: demoWorkspaceName
    },
    membership: {
      userId: demoUserId,
      workspaceId: demoWorkspaceId,
      role: "OWNER"
    }
  });
}

export async function findWorkspaceSessionByLogin(input: {
  email: string;
  workspaceSlug: string;
}): Promise<WorkspaceSession | null> {
  if (!hasDatabaseUrl()) {
    return getDemoSession(input);
  }

  const membership = await db.membership.findFirst({
    where: {
      user: {
        email: input.email.trim().toLowerCase()
      },
      workspace: {
        slug: input.workspaceSlug.trim().toLowerCase()
      }
    },
    include: {
      user: true,
      workspace: true,
      role: true
    }
  });

  if (!membership) {
    return null;
  }

  return createWorkspaceSession({
    userId: membership.user.id,
    workspace: {
      id: membership.workspace.id,
      slug: membership.workspace.slug,
      name: membership.workspace.name
    },
    membership: {
      userId: membership.user.id,
      workspaceId: membership.workspace.id,
      role: membership.role.key
    }
  });
}
