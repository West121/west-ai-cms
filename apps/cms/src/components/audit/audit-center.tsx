"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import type { AuditLogRecord } from "@west-ai-cms/core/cms/types";

type AuditFilters = {
  action: string;
  targetType: string;
  actorId: string;
};

type AuditListResponse = {
  data?: AuditLogRecord[];
  meta?: {
    count?: number;
  };
};

type LocaleCopy = {
  eyebrow: string;
  title: string;
  description: string;
  workspace: string;
  filtersTitle: string;
  action: string;
  targetType: string;
  actorId: string;
  applyFilters: string;
  reset: string;
  refresh: string;
  loading: string;
  empty: string;
  error: string;
  loaded: (count: number) => string;
  columns: {
    createdAt: string;
    action: string;
    target: string;
    actor: string;
    metadata: string;
  };
};

const emptyFilters: AuditFilters = {
  action: "",
  targetType: "",
  actorId: ""
};

function getCopy(locale: string): LocaleCopy {
  if (locale === "en") {
    return {
      eyebrow: "Audit center",
      title: "Audit Center",
      description:
        "Review recent workspace activity, search by action or target type, and narrow results by actor.",
      workspace: "Active workspace",
      filtersTitle: "Filters",
      action: "Action",
      targetType: "Target type",
      actorId: "Actor",
      applyFilters: "Apply filters",
      reset: "Reset",
      refresh: "Refresh",
      loading: "Loading audit logs...",
      empty: "No audit logs found.",
      error: "Failed to load audit logs.",
      loaded: (count) => `${count} record${count === 1 ? "" : "s"}`,
      columns: {
        createdAt: "Created at",
        action: "Action",
        target: "Target",
        actor: "Actor",
        metadata: "Metadata"
      }
    };
  }

  return {
    eyebrow: "审计中心",
    title: "审计中心",
    description: "查看工作区最近活动，按动作或目标类型筛选，也可以按执行人收窄结果。",
    workspace: "当前工作区",
    filtersTitle: "筛选条件",
    action: "动作",
    targetType: "目标类型",
    actorId: "执行人",
    applyFilters: "应用筛选",
    reset: "重置",
    refresh: "刷新",
    loading: "正在加载审计日志...",
    empty: "暂无审计日志。",
    error: "审计日志加载失败。",
    loaded: (count) => `${count} 条记录`,
    columns: {
      createdAt: "创建时间",
      action: "动作",
      target: "目标",
      actor: "执行人",
      metadata: "元数据"
    }
  };
}

function formatDate(value: string, locale: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function formatMetadata(value: Record<string, unknown> | undefined) {
  if (!value || Object.keys(value).length === 0) {
    return "—";
  }

  try {
    return JSON.stringify(value);
  } catch {
    return "—";
  }
}

function buildAuditUrl(workspaceId: string, filters: AuditFilters) {
  const params = new URLSearchParams({ workspaceId });

  if (filters.action.trim()) {
    params.set("action", filters.action.trim());
  }

  if (filters.targetType.trim()) {
    params.set("targetType", filters.targetType.trim());
  }

  if (filters.actorId.trim()) {
    params.set("actorId", filters.actorId.trim());
  }

  return `/api/admin/audit?${params.toString()}`;
}

export function AuditCenter({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const locale = useLocale();
  const copy = useMemo(() => getCopy(locale), [locale]);
  const [draftFilters, setDraftFilters] = useState<AuditFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<AuditFilters>(emptyFilters);
  const [refreshKey, setRefreshKey] = useState(0);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(copy.loading);

  useEffect(() => {
    let cancelled = false;

    async function loadLogs() {
      setLoading(true);
      setErrorMessage(null);
      setStatusMessage(copy.loading);

      try {
        const response = await fetch(buildAuditUrl(workspaceId, appliedFilters), {
          method: "GET",
          cache: "no-store"
        });

        if (!response.ok) {
          throw new Error(`Failed to load audit logs (${response.status})`);
        }

        const payload = (await response.json()) as AuditListResponse;
        const nextLogs = payload.data ?? [];

        if (cancelled) {
          return;
        }

        setLogs(nextLogs);
        setStatusMessage(copy.loaded(payload.meta?.count ?? nextLogs.length));
      } catch (error) {
        if (cancelled) {
          return;
        }

        setLogs([]);
        setErrorMessage(error instanceof Error ? error.message : copy.error);
        setStatusMessage(copy.error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadLogs();

    return () => {
      cancelled = true;
    };
  }, [appliedFilters, copy, refreshKey, workspaceId]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters({
      action: draftFilters.action.trim(),
      targetType: draftFilters.targetType.trim(),
      actorId: draftFilters.actorId.trim()
    });
  }

  function handleReset() {
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setRefreshKey((value) => value + 1);
  }

  return (
    <section
      style={{
        display: "grid",
        gap: "1.5rem",
        maxWidth: "76rem"
      }}
    >
      <div>
        <p
          style={{
            margin: 0,
            color: "#7f5a18",
            fontSize: "0.875rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em"
          }}
        >
          {copy.eyebrow}
        </p>
        <h1 style={{ fontSize: "2.5rem", margin: "0.35rem 0 0.75rem" }}>{copy.title}</h1>
        <p style={{ fontSize: "1.05rem", lineHeight: 1.7, margin: 0 }}>
          {copy.description}
        </p>
        <p style={{ margin: "0.75rem 0 0", color: "#6d5a44" }}>
          {copy.workspace}: {workspaceId}
        </p>
      </div>

      <form
        aria-label={copy.filtersTitle}
        onSubmit={handleSubmit}
        style={{
          display: "grid",
          gap: "1rem",
          padding: "1.25rem",
          border: "1px solid #d9ceb8",
          borderRadius: "1rem",
          background: "#fffaf0"
        }}
      >
        <div
          style={{
            display: "grid",
            gap: "0.75rem",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))"
          }}
        >
          <label style={labelStyle}>
            <span>{copy.action}</span>
            <input
              value={draftFilters.action}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, action: event.target.value }))
              }
              style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            <span>{copy.targetType}</span>
            <input
              value={draftFilters.targetType}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, targetType: event.target.value }))
              }
              style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            <span>{copy.actorId}</span>
            <input
              value={draftFilters.actorId}
              onChange={(event) =>
                setDraftFilters((current) => ({ ...current, actorId: event.target.value }))
              }
              style={inputStyle}
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <button type="submit" style={buttonStyle}>
            {copy.applyFilters}
          </button>
          <button type="button" onClick={handleReset} style={secondaryButtonStyle}>
            {copy.reset}
          </button>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            style={secondaryButtonStyle}
          >
            {copy.refresh}
          </button>
          <span role="status" style={{ alignSelf: "center", color: "#6d5a44" }}>
            {statusMessage}
          </span>
        </div>
      </form>

      {errorMessage ? (
        <p role="alert" style={{ margin: 0, color: "#9c2b2b" }}>
          {errorMessage}
        </p>
      ) : null}

      <div
        style={{
          overflowX: "auto",
          border: "1px solid #e2d7c3",
          borderRadius: "1rem",
          background: "#fffdf8"
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={thStyle}>{copy.columns.createdAt}</th>
              <th style={thStyle}>{copy.columns.action}</th>
              <th style={thStyle}>{copy.columns.target}</th>
              <th style={thStyle}>{copy.columns.actor}</th>
              <th style={thStyle}>{copy.columns.metadata}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={emptyCellStyle}>
                  {copy.loading}
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} style={emptyCellStyle}>
                  {copy.empty}
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id}>
                  <td style={tdStyle}>{formatDate(log.createdAt, locale)}</td>
                  <td style={tdStyle}>{log.action}</td>
                  <td style={tdStyle}>
                    {log.targetType}
                    {log.targetId ? ` / ${log.targetId}` : ""}
                  </td>
                  <td style={tdStyle}>{log.actorId ?? "system"}</td>
                  <td style={tdStyle}>{formatMetadata(log.metadata)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const labelStyle = {
  display: "grid",
  gap: "0.45rem"
} as const;

const inputStyle = {
  width: "100%",
  minWidth: 0,
  padding: "0.7rem 0.85rem",
  border: "1px solid #c8bda7",
  borderRadius: "0.75rem",
  background: "#fff"
} as const;

const buttonStyle = {
  padding: "0.72rem 1rem",
  border: "1px solid #8d5d23",
  borderRadius: "999px",
  background: "#8d5d23",
  color: "#fff",
  cursor: "pointer"
} as const;

const secondaryButtonStyle = {
  padding: "0.72rem 1rem",
  border: "1px solid #c8bda7",
  borderRadius: "999px",
  background: "#fff",
  color: "#3d2b11",
  cursor: "pointer"
} as const;

const thStyle = {
  textAlign: "left",
  padding: "0.9rem 1rem",
  borderBottom: "1px solid #e2d7c3",
  background: "#fff8eb",
  fontWeight: 600
} as const;

const tdStyle = {
  padding: "0.9rem 1rem",
  borderBottom: "1px solid #f0e6d4",
  verticalAlign: "top"
} as const;

const emptyCellStyle = {
  padding: "1.25rem",
  textAlign: "center",
  color: "#6d5a44"
} as const;
