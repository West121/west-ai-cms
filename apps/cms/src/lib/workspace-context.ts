import {
  getPermissionsForRole,
  type WorkspacePermissionKey,
  type WorkspaceRoleKey
} from "../../../../packages/auth/src/permissions";
import type {
  WorkspaceMembership,
  WorkspaceSession,
  WorkspaceSummary
} from "../../../../packages/auth/src/session";

export type WorkspaceContextInput = {
  session?: WorkspaceSession | null;
  userId?: string | null;
  workspace?: WorkspaceSummary | null;
  membership?: WorkspaceMembership | null;
  workspaceSlug: string;
  resolveWorkspaceBySlug?: (
    workspaceSlug: string
  ) => Promise<WorkspaceSummary | null> | WorkspaceSummary | null;
  resolveMembership?: (input: {
    userId: string;
    workspaceId: string;
    workspaceSlug: string;
  }) => Promise<WorkspaceMembership | null> | WorkspaceMembership | null;
};

export type WorkspaceContext = {
  userId: string;
  workspaceSlug: string;
  workspace: WorkspaceSummary | null;
  membership: WorkspaceMembership | null;
  permissions: WorkspacePermissionKey[];
};

export async function resolveWorkspaceContext(
  input: WorkspaceContextInput
): Promise<WorkspaceContext> {
  const session = input.session;
  const resolvedWorkspace = input.resolveWorkspaceBySlug
    ? await input.resolveWorkspaceBySlug(input.workspaceSlug)
    : input.workspace ?? null;
  const sessionMatchesRequestedWorkspace =
    !!session && !!resolvedWorkspace && session.workspace.slug === resolvedWorkspace.slug;
  const workspace = sessionMatchesRequestedWorkspace
    ? session.workspace
    : resolvedWorkspace ?? session?.workspace ?? null;

  const membership = sessionMatchesRequestedWorkspace
    ? session.membership
    : input.membership ??
      (input.userId && workspace && input.resolveMembership
        ? await input.resolveMembership({
            userId: input.userId,
            workspaceId: workspace.id,
            workspaceSlug: input.workspaceSlug
          })
        : null);

  return {
    userId: session?.userId ?? input.userId ?? "",
    workspaceSlug: input.workspaceSlug,
    workspace,
    membership,
    permissions: membership ? getPermissionsForRole(membership.role as WorkspaceRoleKey) : []
  };
}
