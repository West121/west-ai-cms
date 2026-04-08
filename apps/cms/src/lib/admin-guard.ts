import { NextResponse } from "next/server";
import {
  canAccessWorkspace,
  getWorkspaceSessionFromRequest,
  type AuthContext
} from "./auth";
import type { WorkspacePermissionKey } from "../../../../packages/auth/src/permissions";
import type { WorkspaceSession } from "../../../../packages/auth/src/session";

export type AdminGuardInput = {
  permission: WorkspacePermissionKey;
  workspaceId?: string | null;
  workspaceSlug?: string | null;
};

export type AdminGuardResult =
  | {
      ok: true;
      session: WorkspaceSession;
      auth: AuthContext;
      workspaceId: string;
      workspaceSlug: string;
    }
  | {
      ok: false;
      response: NextResponse;
    };

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function requireAdminGuard(
  request: Request,
  input: AdminGuardInput
): Promise<AdminGuardResult> {
  const session = await getWorkspaceSessionFromRequest(request);

  if (!session) {
    return {
      ok: false,
      response: unauthorized()
    };
  }

  if (input.workspaceId && input.workspaceId !== session.workspace.id) {
    return {
      ok: false,
      response: forbidden()
    };
  }

  if (input.workspaceSlug && input.workspaceSlug !== session.workspace.slug) {
    return {
      ok: false,
      response: forbidden()
    };
  }

  if (!canAccessWorkspace(session.membership.role, input.permission)) {
    return {
      ok: false,
      response: forbidden()
    };
  }

  return {
    ok: true,
    session,
    auth: {
      userId: session.userId,
      workspace: session.workspace,
      membership: session.membership
    },
    workspaceId: session.workspace.id,
    workspaceSlug: session.workspace.slug
  };
}

export const requireAdminAccess = requireAdminGuard;
