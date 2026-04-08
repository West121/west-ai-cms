"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FieldEditor, type ContentFieldDefinition } from "./field-editor";

type EntryState = "draft" | "in_review" | "approved" | "published" | "archived";

type EntryRevisionRecord = {
  id: string;
  revisionNumber: number;
  state: EntryState;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

type EntryRecord = {
  id: string;
  workspaceId: string;
  contentTypeId: string;
  contentTypeSlug: string;
  slug?: string;
  title?: string;
  values: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  currentRevision: EntryRevisionRecord;
  revisions: EntryRevisionRecord[];
  publicationHistory?: Array<{
    id: string;
    revisionId: string;
    publishedAt: string;
    unpublishedAt?: string;
  }>;
  publishedAt?: string;
};

type EntryListResponse = {
  data: EntryRecord[];
  meta?: {
    count?: number;
  };
};

type ContentTypeRecord = {
  id: string;
  slug: string;
  name: string;
  fields: ContentFieldDefinition[];
};

type ContentTypeListResponse = {
  data?: ContentTypeRecord[];
  contentTypes?: ContentTypeRecord[];
};

type EntryAction = "submit_review" | "approve" | "publish" | "rollback";
type ExtendedEntryAction =
  | EntryAction
  | "reject"
  | "archive"
  | "restore";

type DraftState = {
  contentTypeSlug: string;
  slug: string;
  title: string;
  values: Record<string, unknown>;
};

type WorkflowSummary = {
  action: ExtendedEntryAction;
  previousState: EntryState;
  nextState: EntryState;
  previousRevisionNumber: number;
  nextRevisionNumber: number;
  occurredAt: string;
};

type CmsLocale = "zh-CN" | "en";

const supportedLocales: CmsLocale[] = ["zh-CN", "en"];

const emptyDraft = (): DraftState => ({
  contentTypeSlug: "posts",
  slug: "",
  title: "",
  values: {}
});

const actionsByState: Record<EntryState, ExtendedEntryAction[]> = {
  draft: ["submit_review"],
  in_review: ["approve", "reject"],
  approved: ["publish"],
  published: ["archive"],
  archived: ["restore"]
};

function toDraft(entry: EntryRecord): DraftState {
  return {
    contentTypeSlug: entry.contentTypeSlug,
    slug: entry.slug ?? "",
    title: entry.title ?? "",
    values: { ...(entry.values ?? {}) }
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function getLocalizedValue(value: unknown, locale: CmsLocale) {
  if (!isPlainObject(value)) {
    return value;
  }

  if (value[locale] !== undefined) {
    return value[locale];
  }

  if (value["zh-CN"] !== undefined) {
    return value["zh-CN"];
  }

  if (value.en !== undefined) {
    return value.en;
  }

  const firstValue = Object.values(value)[0];
  return firstValue;
}

function updateLocalizedValue(
  currentValue: unknown,
  locale: CmsLocale,
  nextValue: unknown
) {
  const nextRecord = isPlainObject(currentValue) ? { ...currentValue } : {};

  if (nextValue === undefined) {
    delete nextRecord[locale];
  } else {
    nextRecord[locale] = nextValue;
  }

  return Object.keys(nextRecord).length > 0 ? nextRecord : undefined;
}

function getFieldValue(
  field: ContentFieldDefinition,
  values: Record<string, unknown>,
  locale: CmsLocale
) {
  const fieldValue = values[field.slug];

  return field.localized ? getLocalizedValue(fieldValue, locale) : fieldValue;
}

function updateFieldValue(
  values: Record<string, unknown>,
  field: ContentFieldDefinition,
  locale: CmsLocale,
  nextValue: unknown
) {
  const nextValues = { ...values };

  if (!field.localized) {
    if (nextValue === undefined) {
      delete nextValues[field.slug];
    } else {
      nextValues[field.slug] = nextValue;
    }

    return nextValues;
  }

  const updatedLocalizedValue = updateLocalizedValue(
    nextValues[field.slug],
    locale,
    nextValue
  );

  if (updatedLocalizedValue === undefined) {
    delete nextValues[field.slug];
  } else {
    nextValues[field.slug] = updatedLocalizedValue;
  }

  return nextValues;
}

function getCurrentBodyValue(
  values: Record<string, unknown>,
  locale: CmsLocale
) {
  const bodyValue = values.body;

  return getLocalizedValue(bodyValue, locale);
}

function canRollbackEntry(entry: EntryRecord | null) {
  if (!entry) {
    return false;
  }

  const publicationHistory = entry.publicationHistory ?? [];
  const revisionCount = entry.revisions?.length ?? 0;
  return publicationHistory.length > 1 || revisionCount > 1;
}

async function readErrorMessage(response: Response) {
  try {
    const payload = (await response.json()) as { error?: string };
    return payload.error ?? `Request failed with status ${response.status}`;
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export function EntriesAdminShell({
  workspaceId,
  scopedContentTypeSlug,
  sectionKey
}: Readonly<{
  workspaceId: string;
  scopedContentTypeSlug?: string;
  sectionKey?: "pages" | "posts" | "navigation_menus";
}>) {
  const t = useTranslations("contentEntries");
  const localeSwitcherT = useTranslations("localeSwitcher");
  const tSections = useTranslations("contentSections");
  const locale = useLocale();
  const [activeLocale, setActiveLocale] = useState<CmsLocale>(locale as CmsLocale);
  const [entries, setEntries] = useState<EntryRecord[]>([]);
  const [contentTypes, setContentTypes] = useState<ContentTypeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftState>(emptyDraft);
  const [statusMessage, setStatusMessage] = useState(t("loading"));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [qualityReport, setQualityReport] = useState<{
    score?: number;
    issues?: string[];
  } | null>(null);
  const [workflowSummary, setWorkflowSummary] = useState<WorkflowSummary | null>(null);

  const selectedEntry =
    entries.find((entry) => entry.id === selectedEntryId) ?? null;
  const isEditing = selectedEntry !== null;
  const activeContentType =
    contentTypes.find((item) => item.slug === draft.contentTypeSlug) ?? null;
  const sectionCopy = sectionKey
    ? {
        eyebrow: tSections(`${sectionKey}.eyebrow`),
        title: tSections(`${sectionKey}.title`),
        description: tSections(`${sectionKey}.description`),
        newEntry: tSections(`${sectionKey}.newEntry`)
      }
    : null;
  const extendedActionLabels: Record<ExtendedEntryAction, string> = {
    submit_review: t("submitReview"),
    approve: t("approve"),
    publish: t("publish"),
    rollback: t("rollback"),
    reject: t("reject"),
    archive: t("archive"),
    restore: t("restore")
  };

  function formatStateLabel(state: EntryState) {
    return t(`state.${state}`);
  }

  useEffect(() => {
    setActiveLocale(locale as CmsLocale);
  }, [locale]);

  useEffect(() => {
    if (!scopedContentTypeSlug) {
      return;
    }

    setDraft((current) => ({
      ...current,
      contentTypeSlug: scopedContentTypeSlug
    }));
  }, [scopedContentTypeSlug]);

  async function loadEntries(nextSelectionId?: string | null) {
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        `/api/admin/entries?workspaceId=${workspaceId}`,
        {
          method: "GET",
          cache: "no-store"
        }
      );

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as EntryListResponse;
      const allEntries = payload.data ?? [];
      const nextEntries = scopedContentTypeSlug
        ? allEntries.filter((entry) => entry.contentTypeSlug === scopedContentTypeSlug)
        : allEntries;

      setEntries(nextEntries);

      if (nextSelectionId === null) {
        setSelectedEntryId(null);
        setDraft(emptyDraft());
      } else {
        const preferredEntry =
          (nextSelectionId
            ? nextEntries.find((entry) => entry.id === nextSelectionId)
            : undefined) ?? nextEntries[0] ?? null;

        if (preferredEntry) {
          setSelectedEntryId(preferredEntry.id);
          setDraft(toDraft(preferredEntry));
        } else {
          setSelectedEntryId(null);
          setDraft(emptyDraft());
        }
      }

      setStatusMessage(
        payload.meta?.count !== undefined
          ? t("loaded", { count: payload.meta.count })
          : t("loaded", { count: nextEntries.length })
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("entryListUnavailable")
      );
      setStatusMessage(t("entryListUnavailable"));
    } finally {
      setLoading(false);
    }
  }

  async function loadContentTypes() {
    try {
      const response = await fetch(
        `/api/admin/content-types?workspaceId=${workspaceId}`,
        {
          method: "GET",
          cache: "no-store"
        }
      );

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as ContentTypeListResponse;
      const nextContentTypes = payload.data ?? payload.contentTypes ?? [];

      setContentTypes(nextContentTypes);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("contentTypesUnavailable")
      );
      setStatusMessage(t("contentTypesUnavailable"));
    }
  }

  useEffect(() => {
    void loadEntries();
    void loadContentTypes();
  }, [workspaceId]);

  function selectEntry(entry: EntryRecord) {
    setSelectedEntryId(entry.id);
    setDraft(toDraft(entry));
    setStatusMessage(
      t("editingContentType", {
        name: entry.title ?? t("entryUntitled"),
        slug: entry.slug ?? entry.id
      })
    );
    setErrorMessage(null);
    setQualityReport(null);
    setPreviewUrl(null);
    setWorkflowSummary(null);
  }

  function startNewEntry() {
    setSelectedEntryId(null);
    setDraft({
      ...emptyDraft(),
      contentTypeSlug: scopedContentTypeSlug ?? "posts"
    });
    setStatusMessage(t("createMode"));
    setErrorMessage(null);
    setQualityReport(null);
    setPreviewUrl(null);
    setWorkflowSummary(null);
  }

  function updateDraftValue(field: ContentFieldDefinition, nextValue: unknown) {
    setDraft((current) => {
      return {
        ...current,
        values: updateFieldValue(current.values, field, activeLocale, nextValue)
      };
    });
  }

  async function persistEntry() {
    setSaving(true);
    setErrorMessage(null);

    try {
      const trimmedTitle = draft.title.trim();
      const trimmedSlug = draft.slug.trim();
      const trimmedContentTypeSlug = draft.contentTypeSlug.trim();

      const payload = isEditing
        ? {
            workspaceId,
            entryId: selectedEntry?.id ?? "",
            slug: trimmedSlug || undefined,
            title: trimmedTitle || undefined,
            values: draft.values
          }
        : {
            workspaceId,
            contentTypeSlug: trimmedContentTypeSlug,
            title: trimmedTitle,
            slug: trimmedSlug || undefined,
            values: draft.values
          };

      if (!isEditing && !trimmedContentTypeSlug) {
        throw new Error(t("contentTypeSlugRequired"));
      }

      if (!trimmedTitle) {
        throw new Error(t("entryTitleRequired"));
      }

      const response = await fetch("/api/admin/entries", {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payloadBody = (await response.json()) as { data: EntryRecord };
      const savedEntry = payloadBody.data;

      setStatusMessage(isEditing ? t("entryUpdated") : t("entryCreated"));
      await loadEntries(savedEntry.id);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("changesNotSaved")
      );
      setStatusMessage(t("changesNotSaved"));
    } finally {
      setSaving(false);
    }
  }

  async function transitionEntry(action: ExtendedEntryAction) {
    if (!selectedEntry) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/entries", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId,
          entryId: selectedEntry.id,
          action
        })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as { data: EntryRecord };
      const nextEntry = payload.data;
      setWorkflowSummary({
        action,
        previousState: selectedEntry.currentRevision.state,
        nextState: nextEntry.currentRevision.state,
        previousRevisionNumber: selectedEntry.currentRevision.revisionNumber,
        nextRevisionNumber: nextEntry.currentRevision.revisionNumber,
        occurredAt: nextEntry.currentRevision.updatedAt
      });
      setStatusMessage(
        t("actionDone", { action: extendedActionLabels[action].toLowerCase() })
      );
      await loadEntries(nextEntry.id);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("workflowFailed")
      );
      setStatusMessage(t("workflowFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function generateDraftWithAi() {
    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/ai/generate-draft", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId,
          entryId: selectedEntry?.id,
          contentTypeName: draft.contentTypeSlug,
          title: draft.title,
          body: getCurrentBodyValue(draft.values, activeLocale)
        })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as {
        data?: {
          title?: string;
          body?: string;
          summary?: string;
        };
      };

      const body = payload.data?.body ?? "";
      const summary = payload.data?.summary ?? "";

      setDraft((current) => {
        const bodyField = activeContentType?.fields.find((field) => field.slug === "body");
        const excerptField = activeContentType?.fields.find((field) => field.slug === "excerpt");

        return {
          ...current,
          title: payload.data?.title ?? current.title,
          values: {
            ...current.values,
            ...(bodyField
              ? {
                  body: bodyField.localized
                    ? updateLocalizedValue(current.values.body, activeLocale, body)
                    : body
                }
              : {
                  body
                }),
            ...(excerptField
              ? {
                  excerpt: excerptField.localized
                    ? updateLocalizedValue(current.values.excerpt, activeLocale, summary)
                    : summary
                }
              : {
                  excerpt: summary
                })
          }
        };
      });
      setStatusMessage(t("aiDraftGenerated"));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("aiDraftFailed")
      );
      setStatusMessage(t("aiDraftFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function runQualityCheck() {
    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/admin/ai/check-entry", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          workspaceId,
          entryId: selectedEntry?.id,
          title: draft.title,
          body: getCurrentBodyValue(draft.values, activeLocale)
        })
      });

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as {
        data?: {
          score?: number;
          issues?: string[];
        };
      };

      setQualityReport(payload.data ?? null);
      setStatusMessage(t("qualityCheckComplete"));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("qualityCheckFailed")
      );
      setStatusMessage(t("qualityCheckFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function generatePreviewLink() {
    if (!selectedEntry) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch(
        `/api/admin/entries/${selectedEntry.id}/preview-link`,
        {
          method: "GET",
          cache: "no-store"
        }
      );

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const payload = (await response.json()) as {
        data?: { previewUrl?: string };
      };

      setPreviewUrl(payload.data?.previewUrl ?? null);
      setStatusMessage(t("previewReady"));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : t("previewFailed")
      );
      setStatusMessage(t("previewFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={{ display: "grid", gap: "1.5rem" }}>
      <header style={{ display: "grid", gap: "0.5rem", maxWidth: "52rem" }}>
        <p
          style={{
            margin: 0,
            color: "#7f5a18",
            fontSize: "0.875rem",
            textTransform: "uppercase",
            letterSpacing: "0.08em"
          }}
        >
          {sectionCopy?.eyebrow ?? t("eyebrow")}
        </p>
        <h1 style={{ fontSize: "2.5rem", margin: 0 }}>
          {sectionCopy?.title ?? t("title")}
        </h1>
        <p style={{ fontSize: "1.05rem", lineHeight: 1.7, margin: 0 }}>
          {sectionCopy?.description ?? t("description")}
        </p>
        <p style={{ margin: 0, color: "#5f430f" }}>{statusMessage}</p>
      </header>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "20rem minmax(0, 1fr)",
          gap: "1.25rem",
          alignItems: "start"
        }}
      >
        <aside
          style={{
            border: "1px solid #dbcdb6",
            borderRadius: "1rem",
            background: "#fffaf0",
            padding: "1rem",
            display: "grid",
            gap: "0.875rem"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem"
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{t("entryList")}</h2>
              <p style={{ margin: "0.25rem 0 0", color: "#6e5940" }}>
                {loading ? t("loading") : t("entryCount", { count: entries.length })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadEntries(selectedEntryId)}
              style={buttonStyle("secondary")}
            >
              {t("refresh")}
            </button>
          </div>

          <button
            type="button"
            onClick={startNewEntry}
            style={buttonStyle("primary")}
          >
            {sectionCopy?.newEntry ?? t("newEntry")}
          </button>

          {errorMessage ? (
            <div
              role="alert"
              style={{
                padding: "0.75rem 0.9rem",
                borderRadius: "0.75rem",
                background: "#fde8e1",
                color: "#8d341a",
                lineHeight: 1.5
              }}
            >
              {errorMessage}
            </div>
          ) : null}

          <div style={{ display: "grid", gap: "0.65rem" }}>
            {entries.map((entry) => {
              const active = entry.id === selectedEntryId;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => selectEntry(entry)}
                  aria-pressed={active}
                  style={{
                    ...entryButtonStyle,
                    borderColor: active ? "#b98933" : "#d9ceb8",
                    background: active ? "#fff2da" : "#fffdf8"
                  }}
                >
                  <div style={{ display: "grid", gap: "0.25rem" }}>
                    <strong style={{ textAlign: "left" }}>
                      {entry.title ?? t("entryUntitled")}
                    </strong>
                    <span style={{ textAlign: "left", color: "#6e5940" }}>
                      {entry.contentTypeSlug}
                      {entry.slug ? ` / ${entry.slug}` : ""}
                    </span>
                  </div>
                  <span
                    style={{
                      alignSelf: "start",
                      padding: "0.25rem 0.5rem",
                      borderRadius: "999px",
                      background: "#f1e4c8",
                      color: "#6a4b15",
                      fontSize: "0.75rem"
                    }}
                  >
                    {formatStateLabel(entry.currentRevision.state)}
                  </span>
                </button>
              );
            })}

            {!loading && entries.length === 0 ? (
              <p style={{ margin: 0, color: "#6e5940" }}>
                {t("empty")}
              </p>
            ) : null}
          </div>
        </aside>

        <article
          style={{
            border: "1px solid #dbcdb6",
            borderRadius: "1rem",
            background: "#fffdf8",
            padding: "1.25rem",
            display: "grid",
            gap: "1rem"
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              alignItems: "center",
              justifyContent: "space-between"
            }}
          >
            <div>
              <p style={{ margin: 0, color: "#7f5a18", fontSize: "0.875rem" }}>
                {isEditing ? t("editing") : t("createDraft")}
              </p>
              <h2 style={{ margin: "0.25rem 0 0" }}>
                {isEditing
                  ? selectedEntry?.title ?? t("entryUntitled")
                  : t("newEntryTitle")}
              </h2>
            </div>
            {selectedEntry ? (
              <span
                style={{
                  padding: "0.35rem 0.75rem",
                  borderRadius: "999px",
                  background: "#f1e4c8",
                  color: "#6a4b15",
                  fontSize: "0.85rem"
                }}
              >
                {formatStateLabel(selectedEntry.currentRevision.state)}
              </span>
            ) : null}
          </div>

          <form
            aria-label={t("contentEntryForm")}
            onSubmit={(event) => {
              event.preventDefault();
              void persistEntry();
            }}
            style={{ display: "grid", gap: "1rem" }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: scopedContentTypeSlug
                  ? "minmax(0, 1fr)"
                  : "repeat(2, minmax(0, 1fr))",
                gap: "1rem"
              }}
            >
              {scopedContentTypeSlug ? null : (
                <Field label={t("contentTypeSlug")}>
                  <input
                    aria-label={t("contentTypeSlug")}
                    value={draft.contentTypeSlug}
                    disabled={isEditing}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        contentTypeSlug: event.target.value
                      }))
                    }
                    placeholder={t("contentTypeSlugPlaceholder")}
                    style={inputStyle()}
                  />
                </Field>
              )}
              <Field label={t("entrySlug")}>
                <input
                  aria-label={t("entrySlug")}
                  value={draft.slug}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      slug: event.target.value
                    }))
                  }
                  placeholder={t("entrySlugPlaceholder")}
                  style={inputStyle()}
                />
              </Field>
            </div>

            <Field label={t("entryTitle")}>
              <input
                aria-label={t("entryTitle")}
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    title: event.target.value
                  }))
                }
                placeholder={t("entryTitlePlaceholder")}
                style={inputStyle()}
              />
            </Field>

            <section
              style={{
                display: "grid",
                gap: "1rem",
                padding: "1rem",
                border: "1px solid #e2d7c3",
                borderRadius: "0.9rem",
                background: "#fff"
              }}
            >
              <div style={{ display: "grid", gap: "0.25rem" }}>
                <strong style={{ color: "#4f3b1a" }}>{t("fieldEditorLabel")}</strong>
                <p style={{ margin: 0, color: "#6e5940" }}>
                  {activeContentType
                    ? t("editingContentType", {
                        name: activeContentType.name,
                        slug: activeContentType.slug
                      })
                    : t("selectPrompt")}
                </p>
              </div>
              <div
                role="group"
                aria-label={localeSwitcherT("label")}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  alignItems: "center"
                }}
              >
                {supportedLocales.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setActiveLocale(item)}
                    aria-pressed={activeLocale === item}
                    style={{
                      ...buttonStyle("secondary"),
                      borderColor: activeLocale === item ? "#7f5a18" : "#ccb998",
                      background: activeLocale === item ? "#f9e7c1" : "#fff8ec"
                    }}
                  >
                    {item === "zh-CN" ? localeSwitcherT("zhCn") : localeSwitcherT("en")}
                  </button>
                ))}
              </div>
              <p style={{ margin: 0, color: "#6e5940" }}>
                {t("localizedFieldHint")}
              </p>

              {activeContentType?.fields.length ? (
                <div style={{ display: "grid", gap: "1rem" }}>
                  {activeContentType.fields.map((field) => (
                    <FieldEditor
                      key={field.slug}
                      field={field}
                      value={getFieldValue(field, draft.values, activeLocale)}
                      disabled={saving}
                      onChange={(nextValue) => updateDraftValue(field, nextValue)}
                    />
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, color: "#6e5940" }}>
                  {t("noFields")}
                </p>
              )}
            </section>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                alignItems: "center"
              }}
            >
              <button
                type="submit"
                disabled={saving}
                style={buttonStyle("primary")}
              >
                {saving
                  ? t("saving")
                  : isEditing
                    ? t("saveChanges")
                    : t("create")}
              </button>
              {isEditing ? (
                <>
                  {actionsByState[selectedEntry.currentRevision.state].map(
                    (action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => void transitionEntry(action)}
                        disabled={saving}
                        style={buttonStyle("secondary")}
                      >
                        {extendedActionLabels[action]}
                      </button>
                    )
                  )}
                  {canRollbackEntry(selectedEntry) ? (
                    <button
                      type="button"
                      onClick={() => void transitionEntry("rollback")}
                      disabled={saving}
                      style={buttonStyle("secondary")}
                    >
                      {t("rollback")}
                    </button>
                  ) : null}
                </>
              ) : null}
              <button
                type="button"
                onClick={() => void generateDraftWithAi()}
                disabled={saving}
                style={buttonStyle("secondary")}
              >
                {t("aiDraft")}
              </button>
              <button
                type="button"
                onClick={() => void runQualityCheck()}
                disabled={saving}
                style={buttonStyle("secondary")}
              >
                {t("qualityCheck")}
              </button>
              {selectedEntry ? (
                <button
                  type="button"
                  onClick={() => void generatePreviewLink()}
                  disabled={saving}
                  style={buttonStyle("secondary")}
                >
                  {t("preview")}
                </button>
              ) : null}
            </div>
          </form>

          {previewUrl ? (
            <div
              style={{
                border: "1px solid #e2d7c3",
                borderRadius: "0.85rem",
                padding: "0.9rem",
                background: "#fff"
              }}
            >
              <strong>{t("previewLinkTitle")}</strong>
              <p style={{ margin: "0.5rem 0 0", color: "#5f430f" }}>
                {t("previewLinkDescription")}
              </p>
              {previewUrl ? (
                <a href={previewUrl} style={{ color: "#8b3a1e" }}>
                  {previewUrl}
                </a>
              ) : (
                <span style={{ color: "#8b3a1e" }}>{t("previewLinkUnavailable")}</span>
              )}
            </div>
          ) : null}

          {workflowSummary ? (
            <div
              style={{
                border: "1px solid #e2d7c3",
                borderRadius: "0.85rem",
                padding: "0.9rem",
                background: "#fff"
              }}
            >
              <strong>{t("workflowSummaryTitle")}</strong>
              <p style={{ margin: "0.5rem 0 0", color: "#5f430f" }}>
                {workflowSummary.action === "rollback"
                  ? t("workflowSummaryRollback", {
                      fromRevision: workflowSummary.previousRevisionNumber,
                      toRevision: workflowSummary.nextRevisionNumber,
                      nextState: formatStateLabel(workflowSummary.nextState)
                    })
                  : t("workflowSummaryMovedTo", {
                      action: extendedActionLabels[workflowSummary.action].toLowerCase(),
                      previousState: formatStateLabel(workflowSummary.previousState),
                      nextState: formatStateLabel(workflowSummary.nextState)
                    })}
              </p>
              <p style={{ margin: "0.35rem 0 0", color: "#6e5940" }}>
                {new Date(workflowSummary.occurredAt).toLocaleString(locale)}
              </p>
            </div>
          ) : null}

          {selectedEntry ? (
            <div
              style={{
                border: "1px solid #e2d7c3",
                borderRadius: "0.85rem",
                padding: "0.9rem",
                background: "#fff"
              }}
            >
              <strong>{t("publicationHistory")}</strong>
              <p style={{ margin: "0.5rem 0 0", color: "#5f430f" }}>
                {t("currentRevision", {
                  revisionNumber: selectedEntry.currentRevision.revisionNumber,
                  state: formatStateLabel(selectedEntry.currentRevision.state)
                })}
              </p>
              <p style={{ margin: "0.35rem 0 0", color: "#5f430f" }}>
                {selectedEntry.publishedAt
                  ? t("publishedAt", {
                      date: new Date(selectedEntry.publishedAt).toLocaleString(locale)
                    })
                  : t("notPublished")}
              </p>
              {selectedEntry.publicationHistory?.length ? (
                <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.5rem" }}>
                  <strong>{t("publicationTimeline")}</strong>
                  {selectedEntry.publicationHistory.map((publication) => (
                    <div
                      key={publication.id}
                      style={{
                        display: "grid",
                        gap: "0.2rem",
                        padding: "0.6rem 0.75rem",
                        borderRadius: "0.75rem",
                        background: "#fffaf0",
                        border: "1px solid #eadfc9"
                      }}
                    >
                      <span style={{ color: "#6a4b15", fontWeight: 600 }}>
                        {t("publishedRevisionAt", {
                          date: new Date(publication.publishedAt).toLocaleString(locale)
                        })}
                      </span>
                      {publication.unpublishedAt ? (
                        <span style={{ color: "#6e5940", fontSize: "0.85rem" }}>
                          {t("unpublishedAt", {
                            date: new Date(publication.unpublishedAt).toLocaleString(locale)
                          })}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
              <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.5rem" }}>
                {(selectedEntry.revisions ?? [selectedEntry.currentRevision]).map((revision) => (
                  <div
                    key={revision.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                      padding: "0.6rem 0.75rem",
                      borderRadius: "0.75rem",
                      background:
                        revision.id === selectedEntry.currentRevision.id ? "#fff2da" : "#fffaf0",
                      border: "1px solid #eadfc9"
                    }}
                  >
                    <div style={{ display: "grid", gap: "0.15rem" }}>
                      <strong>
                        {t("revisionLabel", { revisionNumber: revision.revisionNumber })}
                      </strong>
                      <span style={{ color: "#6e5940", fontSize: "0.85rem" }}>
                        {new Date(revision.updatedAt).toLocaleString(locale)}
                      </span>
                    </div>
                    <span style={{ color: "#6a4b15", fontSize: "0.85rem" }}>
                      {formatStateLabel(revision.state)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {qualityReport ? (
            <div
              style={{
                border: "1px solid #e2d7c3",
                borderRadius: "0.85rem",
                padding: "0.9rem",
                background: "#fff"
              }}
            >
              <strong>{t("qualityReport")}</strong>
              <p style={{ margin: "0.5rem 0 0", color: "#5f430f" }}>
                {t("score", { score: qualityReport.score ?? "n/a" })}
              </p>
              {qualityReport.issues && qualityReport.issues.length > 0 ? (
                <ul style={{ margin: "0.65rem 0 0", paddingLeft: "1.1rem" }}>
                  {qualityReport.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: "0.65rem 0 0", color: "#5f430f" }}>
                  {t("noIssues")}
                </p>
              )}
            </div>
          ) : null}
        </article>
      </div>
    </section>
  );
}

function Field({
  label,
  children
}: Readonly<{
  label: string;
  children: ReactNode;
}>) {
  return (
    <label style={{ display: "grid", gap: "0.5rem" }}>
      <span style={{ fontWeight: 600, color: "#4f3b1a" }}>{label}</span>
      {children}
    </label>
  );
}

function inputStyle(): CSSProperties {
  return {
    width: "100%",
    padding: "0.9rem 1rem",
    borderRadius: "0.85rem",
    border: "1px solid #ccb998",
    background: "#fffdf8",
    color: "#2d2417"
  };
}

function buttonStyle(variant: "primary" | "secondary"): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "2.75rem",
    padding: "0.75rem 1rem",
    borderRadius: "999px",
    border: variant === "primary" ? "1px solid #7f5a18" : "1px solid #ccb998",
    background: variant === "primary" ? "#7f5a18" : "#fff8ec",
    color: variant === "primary" ? "#fffdf8" : "#5f430f",
    fontWeight: 600,
    cursor: "pointer"
  };
}

const entryButtonStyle: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: "0.75rem",
  padding: "0.9rem",
  borderRadius: "0.9rem",
  border: "1px solid #d9ceb8",
  cursor: "pointer"
};
