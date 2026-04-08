"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";

type MediaAssetRecord = {
  id: string;
  workspaceId: string;
  filename: string;
  storageKey: string;
  url: string;
  mimeType: string;
  size: number;
  title?: string;
  altText?: string;
  createdAt: string;
  updatedAt: string;
};

type MediaListResponse =
  | { data?: MediaAssetRecord[] }
  | { mediaAssets?: MediaAssetRecord[] }
  | MediaAssetRecord[];

function normalizeMediaAssets(payload: MediaListResponse): MediaAssetRecord[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    if ("data" in payload && Array.isArray(payload.data)) {
      return payload.data;
    }

    if ("mediaAssets" in payload && Array.isArray(payload.mediaAssets)) {
      return payload.mediaAssets;
    }
  }

  return [];
}

function formatBytes(bytes: number, locale: string) {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "-";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value >= 10 ? 0 : 1
  }).format(value) + ` ${units[unitIndex]}`;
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

function getLocaleCopy(locale: string) {
  if (locale === "en") {
    return {
      eyebrow: "Media library",
      title: "Media Library",
      description: "Upload assets and review the stored filename, title, alt text, size, and URL.",
      workspace: "Active workspace",
      upload: "Upload",
      chooseFile: "Choose file",
      titleLabel: "Title",
      titlePlaceholder: "Hero image",
      altLabel: "Alt text",
      altPlaceholder: "A wide hero banner",
      refresh: "Refresh",
      loading: "Loading media assets...",
      empty: "No media assets yet.",
      error: "Failed to load media assets.",
      uploadError: "Failed to upload the media file.",
      uploadSuccess: "Media file uploaded.",
      columns: {
        filename: "Filename",
        title: "Title",
        altText: "Alt text",
        url: "URL",
        size: "Size",
        createdAt: "Created at"
      }
    };
  }

  return {
    eyebrow: "媒体库",
    title: "媒体库",
    description: "上传素材并查看文件名、标题、替代文本、大小和链接。",
    workspace: "当前工作区",
    upload: "上传",
    chooseFile: "选择文件",
    titleLabel: "标题",
    titlePlaceholder: "头图",
    altLabel: "替代文本",
    altPlaceholder: "一张横幅头图",
    refresh: "刷新",
    loading: "正在加载媒体资源...",
    empty: "暂无媒体资源。",
    error: "媒体资源加载失败。",
    uploadError: "媒体文件上传失败。",
    uploadSuccess: "媒体文件已上传。",
    columns: {
      filename: "文件名",
      title: "标题",
      altText: "替代文本",
      url: "URL",
      size: "大小",
      createdAt: "创建时间"
    }
  };
}

export function MediaLibraryManager({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const locale = useLocale();
  const copy = getLocaleCopy(locale);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [assets, setAssets] = useState<MediaAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadAssets() {
      setLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch(
          `/api/admin/media/upload?workspaceId=${workspaceId}`,
          {
            method: "GET"
          }
        );

        if (!response.ok) {
          throw new Error(`Failed to load media assets (${response.status})`);
        }

        const payload = (await response.json()) as MediaListResponse;
        if (!cancelled) {
          setAssets(normalizeMediaAssets(payload));
        }
      } catch (loadError) {
        if (!cancelled) {
          setAssets([]);
          setErrorMessage(
            loadError instanceof Error ? loadError.message : copy.error
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAssets();

    return () => {
      cancelled = true;
    };
  }, [copy.error, workspaceId]);

  async function refreshAssets() {
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/admin/media/upload?workspaceId=${workspaceId}`, {
        method: "GET"
      });

      if (!response.ok) {
        throw new Error(`Failed to load media assets (${response.status})`);
      }

      const payload = (await response.json()) as MediaListResponse;
      setAssets(normalizeMediaAssets(payload));
    } catch (loadError) {
      setAssets([]);
      setErrorMessage(loadError instanceof Error ? loadError.message : copy.error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedFile) {
      setErrorMessage(copy.uploadError);
      return;
    }

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const formData = new FormData();
    formData.set("workspaceId", workspaceId);
    formData.set("file", selectedFile);
    formData.set("title", title.trim());
    formData.set("altText", altText.trim());

    try {
      const response = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Failed to upload media asset (${response.status})`);
      }

      setTitle("");
      setAltText("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setStatusMessage(copy.uploadSuccess);
      await refreshAssets();
    } catch (uploadError) {
      setErrorMessage(
        uploadError instanceof Error ? uploadError.message : copy.uploadError
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      style={{
        display: "grid",
        gap: "1.5rem",
        maxWidth: "80rem"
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
            gridTemplateColumns: "minmax(0, 1.25fr) repeat(2, minmax(0, 1fr))"
          }}
        >
          <label style={{ display: "grid", gap: "0.45rem" }}>
            <span>{copy.chooseFile}</span>
            <input
              ref={fileInputRef}
              aria-label={copy.chooseFile}
              type="file"
              onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              style={{ maxWidth: "100%" }}
            />
          </label>
          <label style={{ display: "grid", gap: "0.45rem" }}>
            <span>{copy.titleLabel}</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={copy.titlePlaceholder}
              style={inputStyle}
            />
          </label>
          <label style={{ display: "grid", gap: "0.45rem" }}>
            <span>{copy.altLabel}</span>
            <input
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
              placeholder={copy.altPlaceholder}
              style={inputStyle}
            />
          </label>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <button
            type="submit"
            disabled={uploading || selectedFile === null}
            style={buttonStyle}
          >
            {uploading ? `${copy.upload}...` : copy.upload}
          </button>
          <button
            type="button"
            onClick={() => {
              void refreshAssets();
            }}
            disabled={loading}
            style={secondaryButtonStyle}
          >
            {copy.refresh}
          </button>
          {statusMessage ? (
            <span
              role="status"
              style={{
                alignSelf: "center",
                color: "#2f6a3b"
              }}
            >
              {statusMessage}
            </span>
          ) : null}
        </div>

        {errorMessage ? (
          <div
            role="alert"
            style={{
              padding: "0.85rem 1rem",
              borderRadius: "0.75rem",
              background: "#fff1f0",
              color: "#8b1e1e"
            }}
          >
            {errorMessage}
          </div>
        ) : null}
      </form>

      <section
        aria-label={copy.title}
        style={{
          padding: "1.25rem",
          border: "1px solid #d9ceb8",
          borderRadius: "1rem",
          background: "#fff"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "1rem",
            alignItems: "baseline",
            marginBottom: "1rem"
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1.35rem" }}>{copy.title}</h2>
          <span style={{ color: "#6d5a44" }}>
            {loading ? copy.loading : `${assets.length} items`}
          </span>
        </div>

        {loading ? (
          <p style={{ margin: 0 }}>{copy.loading}</p>
        ) : assets.length === 0 ? (
          <p style={{ margin: 0 }}>{copy.empty}</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: "56rem"
              }}
            >
              <thead>
                <tr>
                  {[
                    copy.columns.filename,
                    copy.columns.title,
                    copy.columns.altText,
                    copy.columns.url,
                    copy.columns.size,
                    copy.columns.createdAt
                  ].map((heading) => (
                    <th
                      key={heading}
                      style={{
                        textAlign: "left",
                        fontSize: "0.875rem",
                        color: "#6d5a44",
                        borderBottom: "1px solid #e5dbc8",
                        padding: "0.75rem 0.75rem 0.75rem 0"
                      }}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id}>
                    <td style={cellStyle}>{asset.filename}</td>
                    <td style={cellStyle}>{asset.title ?? "—"}</td>
                    <td style={cellStyle}>{asset.altText ?? "—"}</td>
                    <td style={cellStyle}>
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "#7c5311", wordBreak: "break-all" }}
                      >
                        {asset.url}
                      </a>
                    </td>
                    <td style={cellStyle}>{formatBytes(asset.size, locale)}</td>
                    <td style={cellStyle}>{formatDate(asset.createdAt, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

const inputStyle = {
  minHeight: "2.75rem",
  borderRadius: "0.7rem",
  border: "1px solid #cdbf9f",
  padding: "0.65rem 0.85rem",
  background: "#fff",
  color: "#241a0d"
} as const;

const buttonStyle = {
  minHeight: "2.75rem",
  borderRadius: "0.75rem",
  border: "1px solid #6f4b12",
  background: "#6f4b12",
  color: "#fff",
  padding: "0.65rem 1.1rem",
  cursor: "pointer"
} as const;

const secondaryButtonStyle = {
  ...buttonStyle,
  background: "#fffaf0",
  color: "#6f4b12"
} as const;

const cellStyle = {
  padding: "0.85rem 0.75rem 0.85rem 0",
  verticalAlign: "top",
  borderBottom: "1px solid #f0e5d2"
} as const;

