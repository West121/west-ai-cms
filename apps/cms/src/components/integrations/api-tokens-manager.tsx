"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";

type ApiTokenRecord = {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  scopes: string[];
  isActive: boolean;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
  token?: string;
};

function copyFor(locale: string) {
  return locale === "en"
    ? {
        eyebrow: "Platform access",
        title: "API Tokens",
        description: "Create scoped tokens for external consumers and inspect recent usage metadata.",
        create: "Create token",
        loading: "Loading tokens...",
        empty: "No API tokens yet.",
        name: "Token name",
        scopes: "Scopes",
        latest: "Latest token",
        created: "Token created successfully.",
        neverUsed: "Never used",
        active: "Active",
        inactive: "Inactive"
      }
    : {
        eyebrow: "平台接入",
        title: "API Token",
        description: "为外部消费方创建带 scope 的访问令牌，并查看最近使用信息。",
        create: "创建 Token",
        loading: "正在加载 Token...",
        empty: "暂无 API Token。",
        name: "Token 名称",
        scopes: "权限范围",
        latest: "最新创建的 Token",
        created: "Token 创建成功。",
        neverUsed: "从未使用",
        active: "已启用",
        inactive: "已停用"
      };
}

export function ApiTokensManager({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const locale = useLocale();
  const copy = copyFor(locale);
  const [tokens, setTokens] = useState<ApiTokenRecord[]>([]);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState("read:*");
  const [latestToken, setLatestToken] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadTokens() {
    setLoading(true);
    setError(null);
    const response = await fetch(`/api/admin/tokens?workspaceId=${workspaceId}`);

    if (!response.ok) {
      setLoading(false);
      setError(`Failed to load API tokens (${response.status})`);
      return;
    }

    const payload = (await response.json()) as { data?: ApiTokenRecord[] };
    setTokens(payload.data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    void loadTokens();
  }, [workspaceId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setStatus(null);

    const response = await fetch("/api/admin/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workspaceId,
        name,
        scopes: scopes.split(",").map((item) => item.trim()).filter(Boolean)
      })
    });

    if (!response.ok) {
      setError(`Failed to create API token (${response.status})`);
      return;
    }

    const payload = (await response.json()) as { data?: ApiTokenRecord };
    setLatestToken(payload.data?.token ?? null);
    setName("");
    setScopes("read:*");
    setStatus(copy.created);
    await loadTokens();
  }

  return (
    <section style={{ display: "grid", gap: "1.5rem", maxWidth: "70rem" }}>
      <div>
        <p style={{ margin: 0, color: "#7f5a18", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
          {copy.eyebrow}
        </p>
        <h1 style={{ fontSize: "2.5rem", margin: "0.35rem 0 0.75rem" }}>{copy.title}</h1>
        <p style={{ margin: 0, lineHeight: 1.7 }}>{copy.description}</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.75rem", padding: "1rem", border: "1px solid #dbcdb6", borderRadius: "1rem", background: "#fffaf0" }}>
        <label style={{ display: "grid", gap: "0.4rem" }}>
          <span>{copy.name}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} />
        </label>
        <label style={{ display: "grid", gap: "0.4rem" }}>
          <span>{copy.scopes}</span>
          <input value={scopes} onChange={(event) => setScopes(event.target.value)} style={inputStyle} />
        </label>
        <button type="submit" style={buttonStyle}>{copy.create}</button>
        {status ? <span role="status">{status}</span> : null}
        {error ? <span role="alert">{error}</span> : null}
        {latestToken ? (
          <div style={{ border: "1px solid #e2d7c3", borderRadius: "0.75rem", padding: "0.75rem", background: "#fff" }}>
            <strong>{copy.latest}</strong>
            <p style={{ margin: "0.5rem 0 0", wordBreak: "break-all" }}>{latestToken}</p>
          </div>
        ) : null}
      </form>

      <section style={{ padding: "1rem", border: "1px solid #dbcdb6", borderRadius: "1rem", background: "#fff" }}>
        <h2 style={{ marginTop: 0 }}>{copy.title}</h2>
        {loading ? <p>{copy.loading}</p> : null}
        {!loading && tokens.length === 0 ? <p>{copy.empty}</p> : null}
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {tokens.map((token) => (
            <div key={token.id} style={{ border: "1px solid #eadfc9", borderRadius: "0.75rem", padding: "0.85rem", background: "#fffaf0" }}>
              <strong>{token.name}</strong>
              <p style={{ margin: "0.35rem 0 0" }}>{token.prefix}</p>
              <p style={{ margin: "0.35rem 0 0" }}>{token.scopes.join(", ")}</p>
              <p style={{ margin: "0.35rem 0 0" }}>
                {token.isActive ? copy.active : copy.inactive} · {token.lastUsedAt ? new Date(token.lastUsedAt).toLocaleString(locale) : copy.neverUsed}
              </p>
            </div>
          ))}
        </div>
      </section>
    </section>
  );
}

const inputStyle = {
  minHeight: "2.75rem",
  borderRadius: "0.75rem",
  border: "1px solid #ccb998",
  padding: "0.75rem 0.9rem",
  background: "#fff"
} as const;

const buttonStyle = {
  minHeight: "2.75rem",
  borderRadius: "999px",
  border: "1px solid #7f5a18",
  background: "#7f5a18",
  color: "#fff",
  padding: "0.75rem 1rem"
} as const;
