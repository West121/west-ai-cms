"use client";

import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import { useLocale } from "next-intl";

type SearchResultType = "entry" | "media";

type SearchResult = {
  id: string;
  type: SearchResultType;
  title: string;
  description: string;
  updatedAt: string;
};

type SearchResponse =
  | { data?: SearchResult[]; meta?: { count?: number } }
  | SearchResult[];

function normalizeSearchResults(payload: SearchResponse): SearchResult[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object" && Array.isArray(payload.data)) {
    return payload.data;
  }

  return [];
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

function getCopy(locale: string) {
  if (locale === "en") {
    return {
      eyebrow: "Search",
      title: "Unified Search Entry",
      description:
        "Search entries and media assets in one place with a shared result list.",
      inputLabel: "Search keyword",
      inputPlaceholder: "Type a title, slug, filename, or alt text",
      button: "Search",
      helper: "Search entries by title, slug, or content type slug. Search media by filename, title, or alt text.",
      loading: "Searching...",
      empty: "No results yet.",
      noResults: "No matching entries or media assets.",
      resultCount: (count: number) => `${count} results`,
      resultType: {
        entry: "entry",
        media: "media"
      }
    };
  }

  return {
    eyebrow: "搜索",
    title: "统一搜索入口",
    description: "在同一个入口里搜索内容条目和媒体资源，并查看混合结果。",
    inputLabel: "搜索关键词",
    inputPlaceholder: "输入标题、slug、文件名或替代文本",
    button: "搜索",
    helper: "条目按 title、slug、contentTypeSlug 搜索，媒体按 filename、title、altText 搜索。",
    loading: "正在搜索...",
    empty: "请输入关键词并执行搜索。",
    noResults: "未找到匹配的条目或媒体资源。",
    resultCount: (count: number) => `共 ${count} 条结果`,
    resultType: {
      entry: "entry",
      media: "media"
    }
  };
}

export function SearchCenter({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const locale = useLocale();
  const copy = useMemo(() => getCopy(locale), [locale]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(copy.empty);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextQuery = query.trim();

    if (!nextQuery) {
      setResults([]);
      setErrorMessage(null);
      setStatusMessage(copy.empty);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(copy.loading);

    try {
      const response = await fetch(
        `/api/admin/search?workspaceId=${encodeURIComponent(workspaceId)}&q=${encodeURIComponent(nextQuery)}`,
        {
          method: "GET"
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to search content (${response.status})`);
      }

      const payload = (await response.json()) as SearchResponse;
      const nextResults = normalizeSearchResults(payload);
      setResults(nextResults);
      setStatusMessage(
        nextResults.length > 0 ? copy.resultCount(nextResults.length) : copy.noResults
      );
    } catch (searchError) {
      setResults([]);
      setStatusMessage(copy.empty);
      setErrorMessage(
        searchError instanceof Error ? searchError.message : copy.noResults
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section aria-labelledby="search-center-title" style={{ display: "grid", gap: "1.5rem" }}>
      <header style={{ display: "grid", gap: "0.5rem" }}>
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
        <h1 id="search-center-title" style={{ fontSize: "2.5rem", margin: 0 }}>
          {copy.title}
        </h1>
        <p style={{ fontSize: "1.05rem", lineHeight: 1.7, margin: 0 }}>
          {copy.description}
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        style={{
          display: "grid",
          gap: "0.75rem",
          padding: "1rem",
          border: "1px solid rgba(127, 90, 24, 0.2)",
          borderRadius: "16px",
          background: "rgba(255, 255, 255, 0.72)",
          boxShadow: "0 12px 32px rgba(111, 76, 11, 0.08)"
        }}
      >
        <label htmlFor="search-query" style={{ fontWeight: 600 }}>
          {copy.inputLabel}
        </label>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <input
            id="search-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.inputPlaceholder}
            style={{
              flex: "1 1 18rem",
              minWidth: 0,
              borderRadius: "999px",
              border: "1px solid rgba(127, 90, 24, 0.2)",
              padding: "0.9rem 1rem",
              fontSize: "1rem",
              background: "#fff"
            }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{
              borderRadius: "999px",
              border: "none",
              padding: "0.9rem 1.4rem",
              background: "#7f5a18",
              color: "#fff",
              fontWeight: 700,
              cursor: loading ? "wait" : "pointer"
            }}
          >
            {loading ? copy.loading : copy.button}
          </button>
        </div>
        <p style={{ margin: 0, color: "#6b5d46" }}>{copy.helper}</p>
        <p role="status" aria-live="polite" style={{ margin: 0, color: "#4c3e24" }}>
          {statusMessage}
        </p>
        {errorMessage ? (
          <p role="alert" style={{ margin: 0, color: "#9f3a2f", fontWeight: 600 }}>
            {errorMessage}
          </p>
        ) : null}
      </form>

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {results.length > 0 ? (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.75rem" }}>
            {results.map((result) => (
              <li
                key={result.id}
                style={{
                  display: "grid",
                  gap: "0.35rem",
                  padding: "1rem",
                  borderRadius: "16px",
                  border: "1px solid rgba(127, 90, 24, 0.15)",
                  background: "#fff"
                }}
              >
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      borderRadius: "999px",
                      background: result.type === "entry" ? "#f6e9cf" : "#e1f0ea",
                      color: "#3d2f18",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      padding: "0.35rem 0.6rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em"
                    }}
                  >
                    {copy.resultType[result.type]}
                  </span>
                  <strong style={{ fontSize: "1rem" }}>{result.title}</strong>
                </div>
                <p style={{ margin: 0, color: "#6f614f" }}>{result.description}</p>
                <p style={{ margin: 0, color: "#8b7b64", fontSize: "0.875rem" }}>
                  {formatDate(result.updatedAt, locale)}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
