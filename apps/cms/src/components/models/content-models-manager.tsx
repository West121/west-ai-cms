"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

type ContentTypeField = {
  name: string;
  slug?: string;
  type: "text" | "rich_text" | "slug" | "boolean" | "number" | "json" | "date_time";
  required: boolean;
  localized: boolean;
  aiEnabled: boolean;
};

type ContentTypeItem = {
  id?: string;
  name: string;
  slug: string;
  fields: ContentTypeField[];
};

type FieldDraft = ContentTypeField & { id: string };

type FetchContentTypesResponse =
  | { data?: ContentTypeItem[] }
  | { contentTypes?: ContentTypeItem[] }
  | ContentTypeItem[];

type CreateContentTypeResponse =
  | { data?: ContentTypeItem | ContentTypeItem[] }
  | { contentType?: ContentTypeItem }
  | ContentTypeItem;

const fieldTypes: ContentTypeField["type"][] = [
  "text",
  "rich_text",
  "slug",
  "boolean",
  "number",
  "json",
  "date_time"
];

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function createEmptyFieldDraft(index: number): FieldDraft {
  return {
    id: `field_${index}`,
    name: "",
    slug: "",
    type: "text",
    required: false,
    localized: false,
    aiEnabled: false
  };
}

function normalizeContentTypes(payload: FetchContentTypesResponse): ContentTypeItem[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === "object") {
    if ("data" in payload && Array.isArray(payload.data)) {
      return payload.data;
    }

    if ("contentTypes" in payload && Array.isArray(payload.contentTypes)) {
      return payload.contentTypes;
    }
  }

  return [];
}

function normalizeCreatedContentType(payload: CreateContentTypeResponse): ContentTypeItem | null {
  if (payload && typeof payload === "object") {
    if ("contentType" in payload && payload.contentType) {
      return payload.contentType;
    }

    if ("data" in payload && Array.isArray(payload.data)) {
      return payload.data[0] ?? null;
    }

    if ("data" in payload && payload.data && !Array.isArray(payload.data)) {
      return payload.data;
    }

    if ("name" in payload && "slug" in payload) {
      return payload as ContentTypeItem;
    }
  }

  return null;
}

export function ContentModelsManager({
  workspaceId
}: Readonly<{ workspaceId: string }>) {
  const t = useTranslations("contentModels");
  const locale = useLocale();
  const localeCopy =
    locale === "en"
      ? {
          localized: "Localized",
          aiEnabled: "AI enabled",
          enabled: "Enabled",
          disabled: "Disabled"
        }
      : {
          localized: "本地化",
          aiEnabled: "启用 AI",
          enabled: "已启用",
          disabled: "已关闭"
        };
  const [contentTypes, setContentTypes] = useState<ContentTypeItem[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [fields, setFields] = useState<FieldDraft[]>([createEmptyFieldDraft(1)]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadContentTypes() {
      try {
        const response = await fetch(`/api/admin/content-types?workspaceId=${workspaceId}`, {
          method: "GET"
        });

        if (!response.ok) {
          throw new Error(`Failed to load content types (${response.status})`);
        }

        const payload = (await response.json()) as FetchContentTypesResponse;

        if (!cancelled) {
          setContentTypes(normalizeContentTypes(payload));
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : t("contentTypesUnavailable")
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadContentTypes();

    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  function updateField(id: string, patch: Partial<FieldDraft>) {
    setFields((current) =>
      current.map((field) => (field.id === id ? { ...field, ...patch } : field))
    );
  }

  function addField() {
    setFields((current) => [...current, createEmptyFieldDraft(current.length + 1)]);
  }

  function removeField(id: string) {
    setFields((current) => (current.length > 1 ? current.filter((field) => field.id !== id) : current));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setStatus(null);

    const payload = {
      workspaceId,
      name: name.trim(),
      slug: (slug.trim() || slugify(name)).trim(),
      fields: fields
        .map(({ id: _id, ...field }) => ({
          name: field.name.trim(),
          slug: (field.slug?.trim() || slugify(field.name)).trim(),
          type: field.type,
          required: field.required,
          localized: field.localized,
          aiEnabled: field.aiEnabled
        }))
        .filter((field) => field.name && field.slug)
    };

    try {
      const response = await fetch("/api/admin/content-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(`Failed to save content model (${response.status})`);
      }

      const responsePayload = (await response.json()) as CreateContentTypeResponse;
      const created = normalizeCreatedContentType(responsePayload);

      if (created) {
        setContentTypes((current) => [...current, created]);
      }

      setName("");
      setSlug("");
      setFields([createEmptyFieldDraft(1)]);
      setStatus(t("created"));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      style={{
        display: "grid",
        gap: "1.5rem",
        maxWidth: "68rem"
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
          {t("eyebrow")}
        </p>
        <h1 style={{ fontSize: "2.5rem", margin: "0.35rem 0 0.75rem" }}>{t("title")}</h1>
        <p style={{ fontSize: "1.05rem", lineHeight: 1.7, margin: 0 }}>
          {t("description", { workspaceId })}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.2fr) minmax(20rem, 0.8fr)",
          gap: "1.25rem",
          alignItems: "start"
        }}
      >
        <form
          aria-label={t("formTitle")}
          onSubmit={handleSubmit}
          style={{
            display: "grid",
            gap: "1rem",
            padding: "1.25rem",
            border: "1px solid #dbcdb6",
            borderRadius: "1rem",
            background: "#fffdf8"
          }}
        >
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <label htmlFor="model-name">{t("name")}</label>
            <input
              id="model-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("modelPlaceholder")}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "grid", gap: "0.5rem" }}>
            <label htmlFor="model-slug">{t("slug")}</label>
            <input
              id="model-slug"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder={t("slugPlaceholder")}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "grid", gap: "0.75rem" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{t("fields")}</h2>
              <button
                type="button"
                onClick={addField}
                style={secondaryButtonStyle}
              >
                {t("addField")}
              </button>
            </div>

            {fields.map((field, index) => (
              <fieldset
                key={field.id}
                style={{
                  border: "1px solid #e2d7c3",
                  borderRadius: "0.9rem",
                  padding: "0.9rem",
                  display: "grid",
                  gap: "0.75rem"
                }}
              >
                <legend style={{ padding: "0 0.35rem", color: "#7f5a18" }}>
                  {t("field", { index: index + 1 })}
                </legend>

                <div style={fieldGridStyle}>
                  <label style={labelPairStyle}>
                    <span>{t("fieldName", { index: index + 1 })}</span>
                    <input
                      aria-label={t("fieldName", { index: index + 1 })}
                      value={field.name}
                      onChange={(event) => updateField(field.id, { name: event.target.value })}
                      placeholder={t("fieldNamePlaceholder")}
                      style={inputStyle}
                    />
                  </label>

                  <label style={labelPairStyle}>
                    <span>{t("fieldSlug", { index: index + 1 })}</span>
                    <input
                      aria-label={t("fieldSlug", { index: index + 1 })}
                      value={field.slug ?? ""}
                      onChange={(event) => updateField(field.id, { slug: event.target.value })}
                      placeholder={t("fieldSlugPlaceholder")}
                      style={inputStyle}
                    />
                  </label>

                  <label style={labelPairStyle}>
                    <span>{t("fieldType", { index: index + 1 })}</span>
                    <select
                      aria-label={t("fieldType", { index: index + 1 })}
                      value={field.type}
                      onChange={(event) =>
                        updateField(field.id, {
                          type: event.target.value as ContentTypeField["type"]
                        })
                      }
                      style={inputStyle}
                    >
                      {fieldTypes.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div style={checkboxRowStyle}>
                  <label style={checkboxLabelStyle}>
                    <input
                      aria-label={t("requiredField", { index: index + 1 })}
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) => updateField(field.id, { required: event.target.checked })}
                    />
                    {t("required")}
                  </label>

                  <label style={checkboxLabelStyle}>
                    <input
                      aria-label={`${localeCopy.localized} ${index + 1}`}
                      type="checkbox"
                      checked={field.localized}
                      onChange={(event) =>
                        updateField(field.id, { localized: event.target.checked })
                      }
                    />
                    {localeCopy.localized}
                  </label>

                  <label style={checkboxLabelStyle}>
                    <input
                      aria-label={`${localeCopy.aiEnabled} ${index + 1}`}
                      type="checkbox"
                      checked={field.aiEnabled}
                      onChange={(event) =>
                        updateField(field.id, { aiEnabled: event.target.checked })
                      }
                    />
                    {localeCopy.aiEnabled}
                  </label>

                  <button
                    type="button"
                    onClick={() => removeField(field.id)}
                    disabled={fields.length === 1}
                    aria-label={t("removeFieldAria", { index: index + 1 })}
                    style={secondaryButtonStyle}
                  >
                    {t("removeField")}
                  </button>
                </div>
              </fieldset>
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <button type="submit" disabled={saving} style={primaryButtonStyle}>
              {saving ? t("saving") : t("create")}
            </button>
            <span style={{ color: "#7a6b58", fontSize: "0.95rem" }}>
              {t("workspace", { workspaceId })}
            </span>
          </div>

          {error ? <p style={messageStyle("#8a1f11", "#fde8e4")}>{error}</p> : null}
          {status ? <p style={messageStyle("#255f29", "#eaf7ec")}>{status}</p> : null}
        </form>

        <aside
          style={{
            padding: "1.25rem",
            border: "1px solid #dbcdb6",
            borderRadius: "1rem",
            background: "#fffdf8",
            position: "sticky",
            top: "1.5rem"
          }}
        >
          <h2 style={{ marginTop: 0 }}>{t("title")}</h2>
          {loading ? <p>{t("loading")}</p> : null}
          {!loading && contentTypes.length === 0 ? <p>{t("empty")}</p> : null}
          <div style={{ display: "grid", gap: "0.75rem" }}>
            {contentTypes.map((contentType) => (
              <article
                key={contentType.id ?? contentType.slug}
                style={{
                  border: "1px solid #e2d7c3",
                  borderRadius: "0.85rem",
                  padding: "0.9rem",
                  background: "#fff"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{contentType.name}</h3>
                    <p style={{ margin: "0.2rem 0 0", color: "#7a6b58" }}>{contentType.slug}</p>
                  </div>
                  <span style={badgeStyle}>{t("count", { count: contentType.fields.length })}</span>
                </div>

                <ul style={{ margin: "0.85rem 0 0", paddingLeft: "1.1rem" }}>
                  {contentType.fields.map((field) => (
                    <li key={`${contentType.slug}-${field.slug ?? field.name}`}>
                      {field.name}
                      {field.slug ? ` (${field.slug})` : ""}
                      {field.required ? " *" : ""} - {field.type}
                      <span
                        data-testid={`field-localized-${contentType.slug}-${field.slug ?? field.name}`}
                        style={pillStyle}
                      >
                        {field.localized ? localeCopy.localized : localeCopy.disabled}
                      </span>
                      <span
                        data-testid={`field-ai-${contentType.slug}-${field.slug ?? field.name}`}
                        style={pillStyle}
                      >
                        {field.aiEnabled ? localeCopy.aiEnabled : localeCopy.disabled}
                      </span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "0.9rem 1rem",
  borderRadius: "0.75rem",
  border: "1px solid #ccb998",
  background: "#fff",
  font: "inherit"
};

const primaryButtonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: "999px",
  padding: "0.85rem 1.2rem",
  background: "#1f3c34",
  color: "#fff",
  font: "inherit",
  cursor: "pointer"
};

const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid #ccb998",
  borderRadius: "999px",
  padding: "0.7rem 1rem",
  background: "#fff",
  color: "#5f430f",
  font: "inherit",
  cursor: "pointer"
};

const badgeStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  borderRadius: "999px",
  padding: "0.3rem 0.65rem",
  background: "#f0e6d5",
  color: "#7f5a18",
  fontSize: "0.85rem",
  whiteSpace: "nowrap"
};

const fieldGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "0.75rem"
};

const labelPairStyle: React.CSSProperties = {
  display: "grid",
  gap: "0.4rem"
};

const checkboxRowStyle: React.CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.75rem",
  alignItems: "center",
  justifyContent: "space-between"
};

const checkboxLabelStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.5rem"
};

const pillStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  marginLeft: "0.5rem",
  padding: "0.1rem 0.45rem",
  borderRadius: "999px",
  background: "#f5efe0",
  color: "#7f5a18",
  fontSize: "0.78rem"
};

function messageStyle(color: string, background: string): React.CSSProperties {
  return {
    margin: 0,
    padding: "0.85rem 1rem",
    borderRadius: "0.75rem",
    color,
    background
  };
}
