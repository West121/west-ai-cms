import {
  hasPermission,
  isFixedWorkspaceRole,
  type WorkspacePermissionKey
} from "../../../../packages/auth/src/permissions";
import {
  isWorkspaceSession,
  parseWorkspaceSessionCookie,
  workspaceSessionMaxAgeSeconds,
  workspaceSessionCookieName,
  type WorkspaceRoleKey
} from "../../../../packages/auth/src/session";
import type {
  WorkspaceMembership,
  WorkspaceSession,
  WorkspaceSummary
} from "../../../../packages/auth/src/session";
export {
  createWorkspaceSession,
  createWorkspaceSessionCookie,
  workspaceSessionMaxAgeSeconds,
  workspaceSessionCookieName
} from "../../../../packages/auth/src/session";

export type AuthContextInput = {
  userId?: string | null;
  workspace?: WorkspaceSummary | null;
  membership?: WorkspaceMembership | null;
};

export type AuthContext = {
  userId: string | null;
  workspace: WorkspaceSummary | null;
  membership: WorkspaceMembership | null;
};

export function resolveAuthContext(input: AuthContextInput): AuthContext {
  return {
    userId: input.userId ?? null,
    workspace: input.workspace ?? null,
    membership: input.membership ?? null
  };
}

function getAuthSecret(): string | null {
  const secret = process.env.AUTH_SECRET?.trim();

  return secret ? secret : null;
}

function getCookieHeaderValue(headers: Headers): string | null {
  const cookieHeader = headers.get("cookie");

  return cookieHeader && cookieHeader.trim() ? cookieHeader : null;
}

function getSessionCookieValue(cookieHeader: string): string | null {
  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${workspaceSessionCookieName}=`));

  if (!cookie) {
    return null;
  }

  return cookie.slice(workspaceSessionCookieName.length + 1);
}

export async function getWorkspaceSessionFromRequest(
  request: Pick<Request, "headers">
): Promise<WorkspaceSession | null> {
  const secret = getAuthSecret();
  const cookieHeader = getCookieHeaderValue(request.headers);

  if (!secret || !cookieHeader) {
    return null;
  }

  const cookieValue = getSessionCookieValue(cookieHeader);

  if (!cookieValue) {
    return null;
  }

  return parseWorkspaceSessionCookie(cookieValue, secret);
}

export function isWorkspaceSessionInput(value: unknown): value is WorkspaceSession {
  return isWorkspaceSession(value);
}

export function canAccessWorkspace(
  role: WorkspaceRoleKey,
  permission: WorkspacePermissionKey,
  overrides?: readonly WorkspacePermissionKey[]
): boolean {
  return hasPermission({ role, permission, overrides });
}

export function isValidWorkspaceRole(role: string): role is WorkspaceRoleKey {
  return isFixedWorkspaceRole(role);
}
