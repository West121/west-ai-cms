export type AuditLogRecord = {
  id: string;
  workspaceId: string;
  actorId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type ListAuditLogsInput = {
  workspaceId: string;
  action?: string;
  targetType?: string;
  actorId?: string;
};
