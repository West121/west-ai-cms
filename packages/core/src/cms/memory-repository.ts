import { randomUUID } from "node:crypto";
import { createContentTypeInputSchema } from "../content-types/create-content-type";
import { createEntryInputSchema } from "../entries/create-entry";
import { transitionPublicationState } from "../publication/publish-entry";
import type {
  CmsRepository,
  CreateApiTokenInput,
  CreateAiGenerationInput,
  CreateMediaAssetInput,
  CreateWebhookDeliveryInput,
  CreateWebhookInput,
  UpdateWebhookDeliveryInput
} from "./repository";
import type {
  AuditLogRecord,
  AiGenerationRecord,
  ApiTokenRecord,
  CmsSearchResultRecord,
  ContentTypeInput,
  ContentTypeRecord,
  EntryInput,
  EntryPublicationRecord,
  EntryRecord,
  EntryRevisionRecord,
  EntryValues,
  MediaAssetRecord,
  PreviewEntry,
  PublishedNavigation,
  PublishedPage,
  PublishedPost,
  ListAuditLogsInput,
  TransitionEntryInput,
  UpdateEntryInput,
  WebhookDeliveryRecord,
  WebhookRecord
} from "./types";

type MemoryEntryRecord = EntryRecord & {
  activePublicationRevisionId?: string;
};

type MemoryRepositoryState = {
  workspaces: Array<{
    id: string;
    slug: string;
    name: string;
  }>;
  contentTypes: ContentTypeRecord[];
  entries: MemoryEntryRecord[];
  mediaAssets: MediaAssetRecord[];
  apiTokens: Array<ApiTokenRecord & { tokenHash?: string }>;
  webhooks: WebhookRecord[];
  webhookDeliveries: WebhookDeliveryRecord[];
  aiGenerations: AiGenerationRecord[];
  auditLogs: AuditLogRecord[];
};

function nowIso() {
  return new Date().toISOString();
}

function normalizeValues(values: EntryValues): EntryValues {
  return JSON.parse(JSON.stringify(values));
}

function isLocalizedRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolveLocalizedValue(value: unknown, locale = "zh-CN") {
  if (!isLocalizedRecord(value)) {
    return value;
  }

  const directMatch = value[locale];

  if (directMatch !== undefined) {
    return directMatch;
  }

  if (locale !== "zh-CN" && value["zh-CN"] !== undefined) {
    return value["zh-CN"];
  }

  if (value.en !== undefined) {
    return value.en;
  }

  const [firstValue] = Object.values(value);
  return firstValue;
}

function resolveLocalizedString(value: unknown, locale = "zh-CN") {
  const resolved = resolveLocalizedValue(value, locale);
  return typeof resolved === "string" ? resolved : "";
}

function resolveLocalizedItems(value: unknown, locale = "zh-CN") {
  const resolved = resolveLocalizedValue(value, locale);
  return Array.isArray(resolved) ? resolved : [];
}

function buildExcerpt(values: EntryValues, locale = "zh-CN") {
  const excerptValue = resolveLocalizedString(values.excerpt, locale)
    || resolveLocalizedString(values.summary, locale)
    || resolveLocalizedString(values.body, locale);

  return excerptValue.slice(0, 160);
}

function getWorkspaceIdBySlug(state: MemoryRepositoryState, workspaceSlug: string) {
  return state.workspaces.find((workspace) => workspace.slug === workspaceSlug)?.id ?? null;
}

function resolveWorkspaceId(state: MemoryRepositoryState, workspaceInput: string) {
  const directMatch = state.workspaces.find((workspace) => workspace.id === workspaceInput);

  if (directMatch) {
    return directMatch.id;
  }

  return getWorkspaceIdBySlug(state, workspaceInput);
}

function findContentTypeBySlug(
  state: MemoryRepositoryState,
  workspaceId: string,
  contentTypeSlug: string
) {
  return state.contentTypes.find(
    (contentType) =>
      contentType.workspaceId === workspaceId && contentType.slug === contentTypeSlug
  );
}

function toEntryRecord(entry: MemoryEntryRecord): EntryRecord {
  const revisions = [...entry.revisions].sort(
    (left, right) => right.revisionNumber - left.revisionNumber
  );

  return {
    id: entry.id,
    workspaceId: entry.workspaceId,
    contentTypeId: entry.contentTypeId,
    contentTypeSlug: entry.contentTypeSlug,
    slug: entry.slug,
    title: entry.title,
    values: normalizeValues(entry.values),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    currentRevision: {
      ...entry.currentRevision,
      data: normalizeValues(entry.currentRevision.data)
    },
    revisions: revisions.map((revision) => ({
      ...revision,
      data: normalizeValues(revision.data)
    })),
    publicationHistory: entry.publicationHistory.map((publication) => ({
      ...publication
    })),
    publishedAt: entry.publishedAt
  };
}

function createRevision(input: {
  revisionNumber: number;
  state: EntryRevisionRecord["state"];
  values: EntryValues;
}) {
  const timestamp = nowIso();

  return {
    id: randomUUID(),
    revisionNumber: input.revisionNumber,
    state: input.state,
    data: normalizeValues(input.values),
    createdAt: timestamp,
    updatedAt: timestamp
  } satisfies EntryRevisionRecord;
}

function createPublicationRecord(input: {
  revisionId: string;
  publishedAt?: string;
  unpublishedAt?: string;
}) {
  return {
    id: randomUUID(),
    revisionId: input.revisionId,
    publishedAt: input.publishedAt ?? nowIso(),
    unpublishedAt: input.unpublishedAt
  } satisfies EntryPublicationRecord;
}

function ensureEntry(
  state: MemoryRepositoryState,
  workspaceId: string,
  entryId: string
): MemoryEntryRecord {
  const entry = state.entries.find(
    (item) => item.workspaceId === workspaceId && item.id === entryId
  );

  if (!entry) {
    throw new Error(`Entry ${entryId} not found in workspace ${workspaceId}`);
  }

  return entry;
}

function buildPublishedPost(entry: MemoryEntryRecord, locale = "zh-CN"): PublishedPost | null {
  if (!entry.activePublicationRevisionId || !entry.slug || !entry.publishedAt) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  const title = resolveLocalizedString(publishedRevision.data.title, locale) || entry.title;

  if (!title) {
    return null;
  }

  return {
    id: entry.id,
    slug: entry.slug,
    title,
    excerpt: buildExcerpt(publishedRevision.data, locale),
    publishedAt: entry.publishedAt
  };
}

function buildPublishedPage(entry: MemoryEntryRecord, locale = "zh-CN"): PublishedPage | null {
  if (!entry.activePublicationRevisionId || !entry.slug || !entry.publishedAt) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  const title = resolveLocalizedString(publishedRevision.data.title, locale) || entry.title;

  if (!title) {
    return null;
  }

  return {
    id: entry.id,
    slug: entry.slug,
    title,
    excerpt: buildExcerpt(publishedRevision.data, locale),
    body: resolveLocalizedString(publishedRevision.data.body, locale),
    publishedAt: entry.publishedAt
  };
}

function buildPublishedNavigation(
  entry: MemoryEntryRecord,
  locale = "zh-CN"
): PublishedNavigation | null {
  if (!entry.activePublicationRevisionId || !entry.slug) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  const items = resolveLocalizedItems(publishedRevision.data.items, locale)
    .filter(
      (item): item is { href: string; label: string } =>
        typeof item === "object" &&
        item !== null &&
        "href" in item &&
        typeof item.href === "string" &&
        "label" in item &&
        typeof item.label === "string"
    )
    .map((item) => ({ href: item.href, label: item.label }));

  return {
    key: entry.slug,
    label:
      resolveLocalizedString(publishedRevision.data.label, locale)
      || entry.title
      || "Navigation",
    items
  };
}

function normalizeSearchQuery(query: string) {
  return query.trim().toLowerCase();
}

function includesQuery(value: string | undefined, query: string) {
  if (!value) {
    return false;
  }

  return value.toLowerCase().includes(query);
}

function compareSearchResults(
  left: CmsSearchResultRecord,
  right: CmsSearchResultRecord
) {
  return right.updatedAt.localeCompare(left.updatedAt) || left.type.localeCompare(right.type) || left.title.localeCompare(right.title);
}

function mapEntrySearchResult(entry: MemoryEntryRecord): CmsSearchResultRecord {
  return {
    id: entry.id,
    workspaceId: entry.workspaceId,
    type: "entry",
    title: entry.title ?? entry.slug ?? entry.contentTypeSlug,
    description: [entry.contentTypeSlug, entry.slug].filter(Boolean).join(" · "),
    updatedAt: entry.updatedAt,
    entryId: entry.id,
    contentTypeSlug: entry.contentTypeSlug,
    slug: entry.slug
  };
}

function mapMediaSearchResult(asset: MediaAssetRecord): CmsSearchResultRecord {
  return {
    id: asset.id,
    workspaceId: asset.workspaceId,
    type: "media",
    title: asset.title ?? asset.filename,
    description: [asset.filename, asset.altText].filter(Boolean).join(" · "),
    updatedAt: asset.updatedAt,
    filename: asset.filename
  };
}

function toLocalizedDemoValue<T>(zhCN: T, en: T) {
  return {
    "zh-CN": zhCN,
    en
  };
}

function seedDemoState(state: MemoryRepositoryState) {
  if (state.workspaces.length > 0) {
    return;
  }

  const workspaceId = "workspace_acme";
  state.workspaces.push({
    id: workspaceId,
    slug: "acme",
    name: "Acme Publishing"
  });

  const contentTypes: Array<ContentTypeInput> = [
    {
      workspaceId,
      name: "页面",
      slug: "pages",
      description: "网站页面",
      supportsDraftPublish: true,
      isSystem: true,
      fields: [
        { name: "标题", slug: "title", type: "text", required: true, localized: true },
        { name: "摘要", slug: "excerpt", type: "text", localized: true },
        { name: "正文", slug: "body", type: "rich_text", required: true, localized: true }
      ]
    },
    {
      workspaceId,
      name: "文章",
      slug: "posts",
      description: "博客文章",
      supportsDraftPublish: true,
      isSystem: true,
      fields: [
        { name: "标题", slug: "title", type: "text", required: true, localized: true },
        { name: "摘要", slug: "excerpt", type: "text", localized: true },
        { name: "正文", slug: "body", type: "rich_text", required: true, localized: true }
      ]
    },
    {
      workspaceId,
      name: "导航",
      slug: "navigation",
      description: "导航菜单",
      supportsDraftPublish: true,
      isSystem: true,
      fields: [
        { name: "标签", slug: "label", type: "text", required: true, localized: true },
        { name: "菜单项", slug: "items", type: "json", required: true, localized: true }
      ]
    }
  ];

  for (const contentType of contentTypes) {
    const parsed = createContentTypeInputSchema.parse(contentType);
    const timestamp = nowIso();
    state.contentTypes.push({
      id: randomUUID(),
      workspaceId,
      name: parsed.name,
      slug: parsed.slug,
      description: parsed.description,
      supportsDraftPublish: parsed.supportsDraftPublish,
      isSystem: parsed.isSystem,
      createdAt: timestamp,
      updatedAt: timestamp,
      fields: parsed.fields.map((field) => ({
        id: randomUUID(),
        name: field.name,
        slug: field.slug,
        type: field.type,
        required: field.required ?? false,
        localized: field.localized ?? false,
        aiEnabled: field.aiEnabled ?? false
      }))
    });
  }

  const demoEntries: EntryInput[] = [
    {
      workspaceId,
      contentTypeSlug: "pages",
      slug: "home",
      title: "示例网站",
      values: {
        title: toLocalizedDemoValue("示例网站", "Example Website"),
        excerpt: toLocalizedDemoValue(
          "一个用于展示已发布页面和导航的站点示例。",
          "A sample consumer site for published pages and navigation."
        ),
        body: toLocalizedDemoValue(
          "这是一个展示页面、博客、导航、预览流程和 SEO 内容的中文示例站点。",
          "This is a public frontend example that demonstrates pages, blog posts, navigation, and preview flows."
        )
      }
    },
    {
      workspaceId,
      contentTypeSlug: "posts",
      slug: "hello-world",
      title: "你好，世界",
      values: {
        title: toLocalizedDemoValue("你好，世界", "Hello world"),
        excerpt: toLocalizedDemoValue(
          "这是一篇由 west-ai-cms 交付层提供的示例文章。",
          "A placeholder post served by the west-ai-cms delivery layer."
        ),
        body: toLocalizedDemoValue(
          "你好，世界。这篇文章来自内存仓库中的预置数据。",
          "Hello world. This post comes from the in-memory repository seed."
        )
      }
    },
    {
      workspaceId,
      contentTypeSlug: "navigation",
      slug: "main",
      title: "主导航",
      values: {
        label: toLocalizedDemoValue("主导航", "Primary navigation"),
        items: toLocalizedDemoValue(
          [
            { href: "/", label: "首页" },
            { href: "/blog", label: "博客" }
          ],
          [
            { href: "/", label: "Home" },
            { href: "/blog", label: "Blog" }
          ]
        )
      }
    }
  ];

  for (const entryInput of demoEntries) {
    const parsed = createEntryInputSchema.parse(entryInput);
    const contentType = findContentTypeBySlug(state, workspaceId, parsed.contentTypeSlug);

    if (!contentType) {
      continue;
    }

    const timestamp = nowIso();
    const revision = createRevision({
      revisionNumber: 1,
      state: "published",
      values: parsed.values
    });

    state.entries.push({
      id:
        parsed.contentTypeSlug === "pages" && parsed.slug === "home"
          ? "page_home"
          : parsed.contentTypeSlug === "posts" && parsed.slug === "hello-world"
            ? "post_hello_world"
            : parsed.contentTypeSlug === "navigation" && parsed.slug === "main"
              ? "navigation_main"
              : randomUUID(),
      workspaceId,
      contentTypeId: contentType.id,
      contentTypeSlug: parsed.contentTypeSlug,
      slug: parsed.slug,
      title: parsed.title,
      values: normalizeValues(parsed.values),
      createdAt: timestamp,
      updatedAt: timestamp,
      currentRevision: revision,
      revisions: [revision],
      publicationHistory: [createPublicationRecord({ revisionId: revision.id, publishedAt: timestamp })],
      activePublicationRevisionId: revision.id,
      publishedAt: timestamp
    });
  }
}

export function createInMemoryCmsRepository(
  seedDemoContent = true
): CmsRepository & { state: MemoryRepositoryState } {
  const state: MemoryRepositoryState = {
    workspaces: [],
    contentTypes: [],
    entries: [],
  mediaAssets: [],
  apiTokens: [],
  webhooks: [],
    webhookDeliveries: [],
    aiGenerations: [],
    auditLogs: []
  };

  if (seedDemoContent) {
    seedDemoState(state);
  }

  return {
    state,
    async listAuditLogs(input: ListAuditLogsInput) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;

      return state.auditLogs
        .filter(
          (log) =>
            log.workspaceId === resolvedWorkspaceId &&
            (input.action ? log.action === input.action : true) &&
            (input.targetType ? log.targetType === input.targetType : true) &&
            (input.actorId ? log.actorId === input.actorId : true)
        )
        .slice()
        .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
    },
    async listContentTypes(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;

      return state.contentTypes
        .filter((contentType) => contentType.workspaceId === resolvedWorkspaceId)
        .map((contentType) => ({
          ...contentType,
          fields: contentType.fields.map((field) => ({ ...field }))
        }));
    },
    async createContentType(input) {
      const parsed = createContentTypeInputSchema.parse(input);
      const workspaceId = resolveWorkspaceId(state, parsed.workspaceId) ?? parsed.workspaceId;
      const timestamp = nowIso();
      const record: ContentTypeRecord = {
        id: randomUUID(),
        workspaceId,
        name: parsed.name,
        slug: parsed.slug,
        description: parsed.description,
        supportsDraftPublish: parsed.supportsDraftPublish,
        isSystem: parsed.isSystem,
        fields: parsed.fields.map((field) => ({
          id: randomUUID(),
          name: field.name,
          slug: field.slug,
          type: field.type,
          required: field.required ?? false,
          localized: field.localized ?? false,
          aiEnabled: field.aiEnabled ?? false
        })),
        createdAt: timestamp,
        updatedAt: timestamp
      };

      state.contentTypes.push(record);
      return {
        ...record,
        fields: record.fields.map((field) => ({ ...field }))
      };
    },
    async listEntries(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;

      return state.entries
        .filter((entry) => entry.workspaceId === resolvedWorkspaceId)
        .map((entry) => toEntryRecord(entry));
    },
    async createEntry(input) {
      const parsed = createEntryInputSchema.parse(input);
      const workspaceId = resolveWorkspaceId(state, parsed.workspaceId) ?? parsed.workspaceId;
      const contentType = findContentTypeBySlug(state, workspaceId, parsed.contentTypeSlug);

      if (!contentType) {
        throw new Error(`Content type ${parsed.contentTypeSlug} not found`);
      }

      const timestamp = nowIso();
      const revision = createRevision({
        revisionNumber: 1,
        state: "draft",
        values: parsed.values
      });

      const record: MemoryEntryRecord = {
        id: randomUUID(),
        workspaceId,
        contentTypeId: contentType.id,
        contentTypeSlug: parsed.contentTypeSlug,
        slug: parsed.slug,
        title: parsed.title,
        values: normalizeValues(parsed.values),
        createdAt: timestamp,
      updatedAt: timestamp,
      currentRevision: revision,
      revisions: [revision],
      publicationHistory: []
    };

      state.entries.push(record);
      return toEntryRecord(record);
    },
    async updateEntry(input) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const entry = ensureEntry(state, workspaceId, input.entryId);
      const revision = createRevision({
        revisionNumber: entry.revisions.length + 1,
        state: "draft",
        values: {
          ...entry.currentRevision.data,
          ...normalizeValues(input.values)
        }
      });

      entry.slug = input.slug ?? entry.slug;
      entry.title = input.title ?? entry.title;
      entry.values = normalizeValues(revision.data);
      entry.currentRevision = revision;
      entry.revisions.push(revision);
      entry.updatedAt = nowIso();

      return toEntryRecord(entry);
    },
    async transitionEntry(input) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const entry = ensureEntry(state, workspaceId, input.entryId);

      if (input.action === "rollback") {
        throw new Error("Rollback must be handled by rollbackEntryPublication");
      }

      const nextState = transitionPublicationState({
        currentState: entry.currentRevision.state,
        action: input.action
      });

      entry.currentRevision = {
        ...entry.currentRevision,
        state: nextState,
        updatedAt: nowIso()
      };
      entry.revisions = entry.revisions.map((revision) =>
        revision.id === entry.currentRevision.id ? entry.currentRevision : revision
      );
      entry.updatedAt = nowIso();

      if (input.action === "publish") {
        entry.activePublicationRevisionId = entry.currentRevision.id;
        entry.publishedAt = nowIso();
        entry.publicationHistory = entry.publicationHistory.map((publication) =>
          publication.unpublishedAt
            ? publication
            : {
                ...publication,
                unpublishedAt: entry.publishedAt
              }
        );
        entry.publicationHistory.push(
          createPublicationRecord({
            revisionId: entry.currentRevision.id,
            publishedAt: entry.publishedAt
          })
        );
      }

      if (input.action === "archive") {
        entry.publicationHistory = entry.publicationHistory.map((publication) =>
          publication.unpublishedAt
            ? publication
            : {
                ...publication,
                unpublishedAt: entry.updatedAt
              }
        );
        entry.activePublicationRevisionId = undefined;
        entry.publishedAt = undefined;
      }

      return toEntryRecord(entry);
    },
    async rollbackEntryPublication(input) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const entry = ensureEntry(state, workspaceId, input.entryId);
      const revisions = [...entry.revisions].sort(
        (left, right) => right.revisionNumber - left.revisionNumber
      );

      const currentIndex = revisions.findIndex(
        (revision) => revision.id === entry.currentRevision.id
      );
      const targetRevision = currentIndex >= 0 ? revisions[currentIndex + 1] : null;

      if (!targetRevision) {
        throw new Error("No previous revision available for rollback");
      }

      const rollbackTimestamp = nowIso();
      entry.publicationHistory = entry.publicationHistory.map((publication) =>
        publication.unpublishedAt
          ? publication
          : {
              ...publication,
              unpublishedAt: rollbackTimestamp
            }
      );
      entry.currentRevision = {
        ...targetRevision,
        updatedAt: rollbackTimestamp
      };
      entry.revisions = entry.revisions.map((revision) =>
        revision.id === targetRevision.id ? entry.currentRevision : revision
      );
      entry.values = normalizeValues(targetRevision.data);

      if (targetRevision.state === "published") {
        entry.publicationHistory.push(
          createPublicationRecord({
            revisionId: targetRevision.id,
            publishedAt: rollbackTimestamp
          })
        );
        entry.activePublicationRevisionId = targetRevision.id;
        entry.publishedAt = rollbackTimestamp;
      } else {
        entry.activePublicationRevisionId = undefined;
        entry.publishedAt = undefined;
      }

      entry.updatedAt = rollbackTimestamp;

      return toEntryRecord(entry);
    },
    async listPublishedPostsByWorkspaceSlug(workspaceSlug, locale) {
      const workspaceId = getWorkspaceIdBySlug(state, workspaceSlug);

      if (!workspaceId) {
        return [];
      }

      return state.entries
        .filter(
          (entry) =>
            entry.workspaceId === workspaceId &&
            entry.contentTypeSlug === "posts" &&
            entry.activePublicationRevisionId
        )
        .map((entry) => buildPublishedPost(entry, locale))
        .filter((entry): entry is PublishedPost => entry !== null);
    },
    async getPublishedPageBySlug(workspaceSlug, slug, locale) {
      const workspaceId = getWorkspaceIdBySlug(state, workspaceSlug);

      if (!workspaceId) {
        return null;
      }

      const entry = state.entries.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.contentTypeSlug === "pages" &&
          item.slug === slug &&
          item.activePublicationRevisionId
      );

      return entry ? buildPublishedPage(entry, locale) : null;
    },
    async getPublishedNavigationByKey(workspaceSlug, key, locale) {
      const workspaceId = getWorkspaceIdBySlug(state, workspaceSlug);

      if (!workspaceId) {
        return null;
      }

      const entry = state.entries.find(
        (item) =>
          item.workspaceId === workspaceId &&
          item.contentTypeSlug === "navigation" &&
          item.slug === key &&
          item.activePublicationRevisionId
      );

      return entry ? buildPublishedNavigation(entry, locale) : null;
    },
    async getPreviewEntry(workspaceSlug, entryId) {
      const workspaceId = getWorkspaceIdBySlug(state, workspaceSlug);

      if (!workspaceId) {
        return null;
      }

      const entry = state.entries.find(
        (item) => item.workspaceId === workspaceId && item.id === entryId
      );

      if (!entry) {
        return null;
      }

      return {
        id: entry.id,
        slug: entry.slug,
        title: entry.title,
        body: resolveLocalizedString(entry.currentRevision.data.body) || undefined,
        status: entry.currentRevision.state,
        type: entry.contentTypeSlug.slice(0, -1) || entry.contentTypeSlug,
        values: normalizeValues(entry.currentRevision.data)
      } satisfies PreviewEntry;
    },
    async listMediaAssets(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.mediaAssets.filter((asset) => asset.workspaceId === resolvedWorkspaceId);
    },
    async createMediaAsset(input: CreateMediaAssetInput) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const timestamp = nowIso();
      const asset: MediaAssetRecord = {
        id: randomUUID(),
        ...input,
        workspaceId,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      state.mediaAssets.push(asset);
      return asset;
    },
    async searchWorkspaceContent(workspaceId, query) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      const normalizedQuery = normalizeSearchQuery(query);

      if (!normalizedQuery) {
        return [];
      }

      const entryResults = state.entries
        .filter((entry) => entry.workspaceId === resolvedWorkspaceId)
        .filter(
          (entry) =>
            includesQuery(entry.title, normalizedQuery) ||
            includesQuery(entry.slug, normalizedQuery) ||
            includesQuery(entry.contentTypeSlug, normalizedQuery)
        )
        .map((entry) => mapEntrySearchResult(entry));

      const mediaResults = state.mediaAssets
        .filter((asset) => asset.workspaceId === resolvedWorkspaceId)
        .filter(
          (asset) =>
            includesQuery(asset.filename, normalizedQuery) ||
            includesQuery(asset.title, normalizedQuery) ||
            includesQuery(asset.altText, normalizedQuery)
        )
        .map((asset) => mapMediaSearchResult(asset));

      return [...entryResults, ...mediaResults].sort(compareSearchResults);
    },
    async listApiTokens(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.apiTokens
        .filter((token) => token.workspaceId === resolvedWorkspaceId)
        .map(({ tokenHash: _tokenHash, ...token }) => token);
    },
    async createApiToken(input: CreateApiTokenInput) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const timestamp = nowIso();
      const token: ApiTokenRecord & { tokenHash?: string } = {
        id: randomUUID(),
        workspaceId,
        name: input.name,
        prefix: input.prefix,
        scopes: [...input.scopes],
        isActive: input.isActive,
        createdAt: timestamp,
        updatedAt: timestamp,
        tokenHash: input.tokenHash
      };

      state.apiTokens.push(token);
      const { tokenHash: _tokenHash, ...safeToken } = token;
      return safeToken;
    },
    async findApiTokenByHash(tokenHash: string) {
      const token = state.apiTokens.find((item) => item.tokenHash === tokenHash);

      if (!token) {
        return null;
      }

      const { tokenHash: _tokenHash, ...safeToken } = token;
      return safeToken;
    },
    async touchApiToken(id: string) {
      const token = state.apiTokens.find((item) => item.id === id);

      if (!token) {
        return null;
      }

      const timestamp = nowIso();
      token.lastUsedAt = timestamp;
      token.updatedAt = timestamp;

      const { tokenHash: _tokenHash, ...safeToken } = token;
      return safeToken;
    },
    async listWebhooks(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.webhooks.filter((webhook) => webhook.workspaceId === resolvedWorkspaceId);
    },
    async listWebhookDeliveries(workspaceId, webhookId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.webhookDeliveries.filter(
        (delivery) =>
          delivery.workspaceId === resolvedWorkspaceId &&
          (webhookId ? delivery.webhookId === webhookId : true)
      );
    },
    async createWebhook(input: CreateWebhookInput) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const timestamp = nowIso();
      const webhook: WebhookRecord = {
        id: randomUUID(),
        ...input,
        workspaceId,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      state.webhooks.push(webhook);
      return webhook;
    },
    async createWebhookDelivery(input: CreateWebhookDeliveryInput) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const timestamp = nowIso();
      const delivery: WebhookDeliveryRecord = {
        id: randomUUID(),
        ...input,
        workspaceId,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      state.webhookDeliveries.push(delivery);
      return delivery;
    },
    async updateWebhookDelivery(input: UpdateWebhookDeliveryInput) {
      const index = state.webhookDeliveries.findIndex((delivery) => delivery.id === input.id);

      if (index === -1) {
        return null;
      }

      const current = state.webhookDeliveries[index]!;
      const updated: WebhookDeliveryRecord = {
        ...current,
        ...input,
        updatedAt: nowIso()
      };

      state.webhookDeliveries[index] = updated;
      return updated;
    },
    async listAiGenerations(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.aiGenerations.filter(
        (generation) => generation.workspaceId === resolvedWorkspaceId
      );
    },
    async createAiGeneration(input: CreateAiGenerationInput) {
      const workspaceId = resolveWorkspaceId(state, input.workspaceId) ?? input.workspaceId;
      const timestamp = nowIso();
      const generation: AiGenerationRecord = {
        id: randomUUID(),
        ...input,
        workspaceId,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      state.aiGenerations.push(generation);
      return generation;
    }
  };
}
