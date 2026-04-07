import { isWorkspaceRoleKey, workspaceRoleKeys, type WorkspaceRoleKey } from "./session";

export const workspacePermissionKeys = [
  "manage_workspace",
  "manage_members",
  "manage_models",
  "manage_media",
  "manage_tokens",
  "manage_webhooks",
  "create_content",
  "edit_content",
  "submit_review",
  "approve_content",
  "publish_content",
  "rollback_content",
  "use_ai"
] as const;

export type WorkspacePermissionKey = (typeof workspacePermissionKeys)[number];

export const defaultRolePermissions: Record<
  WorkspaceRoleKey,
  readonly WorkspacePermissionKey[]
> = {
  OWNER: workspacePermissionKeys,
  ADMIN: [
    "manage_members",
    "manage_models",
    "manage_media",
    "manage_tokens",
    "manage_webhooks",
    "create_content",
    "edit_content",
    "submit_review",
    "approve_content",
    "publish_content",
    "rollback_content",
    "use_ai"
  ],
  EDITOR: [
    "manage_media",
    "create_content",
    "edit_content",
    "submit_review",
    "approve_content",
    "publish_content",
    "rollback_content",
    "use_ai"
  ],
  AUTHOR: [
    "manage_media",
    "create_content",
    "edit_content",
    "submit_review",
    "use_ai"
  ],
  VIEWER: ["use_ai"]
};

export type PermissionCheckInput = {
  role: WorkspaceRoleKey;
  permission: WorkspacePermissionKey;
  overrides?: readonly WorkspacePermissionKey[];
};

export function hasPermission({
  role,
  permission,
  overrides = []
}: PermissionCheckInput): boolean {
  if (!isWorkspaceRoleKey(role)) {
    return false;
  }

  return overrides.includes(permission) || defaultRolePermissions[role].includes(permission);
}

export function getPermissionsForRole(
  role: WorkspaceRoleKey,
  overrides: readonly WorkspacePermissionKey[] = []
): WorkspacePermissionKey[] {
  if (!isWorkspaceRoleKey(role)) {
    return [];
  }

  const permissions = new Set<WorkspacePermissionKey>(defaultRolePermissions[role]);

  for (const permission of overrides) {
    permissions.add(permission);
  }

  return [...permissions];
}

export function isWorkspacePermissionKey(value: string): value is WorkspacePermissionKey {
  return workspacePermissionKeys.includes(value as WorkspacePermissionKey);
}

export function isFixedWorkspaceRole(role: string): role is WorkspaceRoleKey {
  return workspaceRoleKeys.includes(role as WorkspaceRoleKey);
}

export type { WorkspaceRoleKey } from "./session";
