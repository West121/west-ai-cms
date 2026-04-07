import { randomUUID } from "node:crypto";
import { createContentTypeInputSchema } from "../content-types/create-content-type";
import { createEntryInputSchema } from "../entries/create-entry";
import { transitionPublicationState } from "../publication/publish-entry";
import type {
  CmsRepository,
  CreateAiGenerationInput,
  CreateMediaAssetInput,
  CreateWebhookDeliveryInput,
  CreateWebhookInput
} from "./repository";
import type {
  AiGenerationRecord,
  ContentTypeInput,
  ContentTypeRecord,
  EntryInput,
  EntryRecord,
  EntryRevisionRecord,
  EntryValues,
  MediaAssetRecord,
  PreviewEntry,
  PublishedNavigation,
  PublishedPage,
  PublishedPost,
  TransitionEntryInput,
  UpdateEntryInput,
  WebhookDeliveryRecord,
  WebhookRecord
} from "./types";

type MemoryEntryRecord = EntryRecord & {
  revisions: EntryRevisionRecord[];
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
  webhooks: WebhookRecord[];
  webhookDeliveries: WebhookDeliveryRecord[];
  aiGenerations: AiGenerationRecord[];
};

function nowIso() {
  return new Date().toISOString();
}

function normalizeValues(values: EntryValues): EntryValues {
  return JSON.parse(JSON.stringify(values));
}

function buildExcerpt(values: EntryValues) {
  const excerptValue =
    typeof values.excerpt === "string"
      ? values.excerpt
      : typeof values.summary === "string"
        ? values.summary
        : typeof values.body === "string"
          ? values.body
          : "";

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

function buildPublishedPost(entry: MemoryEntryRecord): PublishedPost | null {
  if (!entry.activePublicationRevisionId || !entry.slug || !entry.title || !entry.publishedAt) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  return {
    id: entry.id,
    slug: entry.slug,
    title: entry.title,
    excerpt: buildExcerpt(publishedRevision.data),
    publishedAt: entry.publishedAt
  };
}

function buildPublishedPage(entry: MemoryEntryRecord): PublishedPage | null {
  if (!entry.activePublicationRevisionId || !entry.slug || !entry.title || !entry.publishedAt) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  return {
    id: entry.id,
    slug: entry.slug,
    title: entry.title,
    excerpt: buildExcerpt(publishedRevision.data),
    body: typeof publishedRevision.data.body === "string" ? publishedRevision.data.body : "",
    publishedAt: entry.publishedAt
  };
}

function buildPublishedNavigation(entry: MemoryEntryRecord): PublishedNavigation | null {
  if (!entry.activePublicationRevisionId || !entry.slug) {
    return null;
  }

  const publishedRevision = entry.revisions.find(
    (revision) => revision.id === entry.activePublicationRevisionId
  );

  if (!publishedRevision) {
    return null;
  }

  const items = Array.isArray(publishedRevision.data.items)
    ? publishedRevision.data.items
        .filter(
          (item): item is { href: string; label: string } =>
            typeof item === "object" &&
            item !== null &&
            "href" in item &&
            typeof item.href === "string" &&
            "label" in item &&
            typeof item.label === "string"
        )
        .map((item) => ({ href: item.href, label: item.label }))
    : [];

  return {
    key: entry.slug,
    label:
      typeof publishedRevision.data.label === "string"
        ? publishedRevision.data.label
        : entry.title ?? "Navigation",
    items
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
        { name: "标题", slug: "title", type: "text", required: true },
        { name: "摘要", slug: "excerpt", type: "text" },
        { name: "正文", slug: "body", type: "rich_text", required: true }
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
        { name: "标题", slug: "title", type: "text", required: true },
        { name: "摘要", slug: "excerpt", type: "text" },
        { name: "正文", slug: "body", type: "rich_text", required: true }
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
        { name: "标签", slug: "label", type: "text", required: true },
        { name: "菜单项", slug: "items", type: "json", required: true }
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
        excerpt: "一个用于展示已发布页面和导航的站点示例。",
        body: "这是一个展示页面、博客、导航、预览流程和 SEO 内容的中文示例站点。"
      }
    },
    {
      workspaceId,
      contentTypeSlug: "posts",
      slug: "hello-world",
      title: "你好，世界",
      values: {
        excerpt: "这是一篇由 west-ai-cms 交付层提供的示例文章。",
        body: "你好，世界。这篇文章来自内存仓库中的预置数据。"
      }
    },
    {
      workspaceId,
      contentTypeSlug: "navigation",
      slug: "main",
      title: "主导航",
      values: {
        label: "主导航",
        items: [
          { href: "/", label: "首页" },
          { href: "/blog", label: "博客" }
        ]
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
    webhooks: [],
    webhookDeliveries: [],
    aiGenerations: []
  };

  if (seedDemoContent) {
    seedDemoState(state);
  }

  return {
    state,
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
        revisions: [revision]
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
      }

      if (input.action === "archive") {
        entry.activePublicationRevisionId = undefined;
        entry.publishedAt = undefined;
      }

      return toEntryRecord(entry);
    },
    async listPublishedPostsByWorkspaceSlug(workspaceSlug) {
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
        .map((entry) => buildPublishedPost(entry))
        .filter((entry): entry is PublishedPost => entry !== null);
    },
    async getPublishedPageBySlug(workspaceSlug, slug) {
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

      return entry ? buildPublishedPage(entry) : null;
    },
    async getPublishedNavigationByKey(workspaceSlug, key) {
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

      return entry ? buildPublishedNavigation(entry) : null;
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
        body:
          typeof entry.currentRevision.data.body === "string"
            ? entry.currentRevision.data.body
            : undefined,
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
    async listWebhooks(workspaceId) {
      const resolvedWorkspaceId = resolveWorkspaceId(state, workspaceId) ?? workspaceId;
      return state.webhooks.filter((webhook) => webhook.workspaceId === resolvedWorkspaceId);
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
