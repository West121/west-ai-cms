import { PrismaClient, type Prisma } from "@prisma/client";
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
  EntryRecord,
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

type DbLike = PrismaClient | Prisma.TransactionClient;

const globalForPrisma = globalThis as typeof globalThis & {
  westAiCmsPrisma?: PrismaClient;
};

const db = globalForPrisma.westAiCmsPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.westAiCmsPrisma = db;
}

function toIso(value: Date) {
  return value.toISOString();
}

function toEntryState(value: string) {
  return value.toLowerCase() as EntryRecord["currentRevision"]["state"];
}

function asRecord(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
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

function buildExcerpt(values: Record<string, unknown>, locale = "zh-CN") {
  const excerptValue = resolveLocalizedString(values.excerpt, locale)
    || resolveLocalizedString(values.summary, locale)
    || resolveLocalizedString(values.body, locale);

  return excerptValue.slice(0, 160);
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

function mapEntrySearchResult(record: any): CmsSearchResultRecord {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    type: "entry",
    title: record.title ?? record.slug ?? record.contentType.slug,
    description: [record.contentType.slug, record.slug].filter(Boolean).join(" · "),
    updatedAt: toIso(record.updatedAt),
    entryId: record.id,
    contentTypeSlug: record.contentType.slug,
    slug: record.slug ?? undefined
  };
}

function mapMediaSearchResult(record: any): CmsSearchResultRecord {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    type: "media",
    title: record.title ?? record.filename,
    description: [record.filename, record.altText].filter(Boolean).join(" · "),
    updatedAt: toIso(record.updatedAt),
    filename: record.filename
  };
}

function flattenFieldValues(
  workspaceId: string,
  entryId: string,
  values: EntryValues,
  fields: Array<{ slug: string; localized: boolean }>
): Prisma.EntryFieldValueCreateManyInput[] {
  const fieldMap = new Map(fields.map((field) => [field.slug, field]));

  return Object.entries(values).flatMap<Prisma.EntryFieldValueCreateManyInput>(
    ([fieldSlug, value]) => {
    const definition = fieldMap.get(fieldSlug);

    if (definition?.localized && isLocalizedRecord(value)) {
      return Object.entries(value).map(([locale, localizedValue]) => ({
        workspaceId,
        entryId,
        fieldSlug,
        locale,
        value: localizedValue as Prisma.InputJsonValue
      }));
    }

    return [
      {
        workspaceId,
        entryId,
        fieldSlug,
        value: value as Prisma.InputJsonValue
      }
    ];
  }
  );
}

async function resolveWorkspaceId(database: DbLike, workspaceInput: string) {
  const workspace = await database.workspace.findFirst({
    where: {
      OR: [{ id: workspaceInput }, { slug: workspaceInput }]
    },
    select: {
      id: true
    }
  });

  return workspace?.id ?? workspaceInput;
}

async function getEntryOrThrow(database: DbLike, workspaceId: string, entryId: string) {
  const entry = await database.entry.findFirst({
    where: {
      id: entryId,
      workspaceId
    },
    include: {
      contentType: {
        include: {
          fields: {
            select: {
              slug: true,
              localized: true
            }
          }
        }
      },
      currentRevision: true,
      revisions: {
        orderBy: {
          revisionNumber: "desc"
        }
      },
      publications: {
        orderBy: {
          publishedAt: "desc"
        }
      }
    }
  });

  if (!entry || !entry.currentRevision) {
    throw new Error(`Entry ${entryId} not found in workspace ${workspaceId}`);
  }

  return entry;
}

function mapContentType(record: any) {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    name: record.name,
    slug: record.slug,
    description: record.description ?? undefined,
    supportsDraftPublish: record.supportsDraftPublish,
    isSystem: record.isSystem,
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt),
    fields: []
  } satisfies Omit<ContentTypeRecord, "fields"> & { fields: ContentTypeRecord["fields"] };
}

function mapContentTypeWithFields(record: any): ContentTypeRecord {
  return {
    ...mapContentType(record),
    fields: record.fields.map((field: any) => ({
      id: field.id,
      name: field.name,
      slug: field.slug,
      type: field.type.toLowerCase(),
      required: field.required,
      localized: field.localized,
      aiEnabled: field.aiEnabled
    }))
  };
}

function mapEntry(record: any): EntryRecord {
  const publication =
    record.publications.find((item: any) => item.unpublishedAt === null) ?? null;
  const currentRevision = record.currentRevision!;

  return {
    id: record.id,
    workspaceId: record.workspaceId,
    contentTypeId: record.contentTypeId,
    contentTypeSlug: record.contentType.slug,
    slug: record.slug ?? undefined,
    title: record.title ?? undefined,
    values: asRecord(currentRevision.data),
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt),
    currentRevision: {
      id: currentRevision.id,
      revisionNumber: currentRevision.revisionNumber,
      state: toEntryState(currentRevision.state),
      data: asRecord(currentRevision.data),
      createdAt: toIso(currentRevision.createdAt),
      updatedAt: toIso(currentRevision.updatedAt)
    },
    revisions: record.revisions.map((revision: any) => ({
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      state: toEntryState(revision.state),
      data: asRecord(revision.data),
      createdAt: toIso(revision.createdAt),
      updatedAt: toIso(revision.updatedAt)
    })),
    publicationHistory: record.publications.map((publication: any) => ({
      id: publication.id,
      revisionId: publication.revisionId,
      publishedAt: toIso(publication.publishedAt),
      unpublishedAt: publication.unpublishedAt ? toIso(publication.unpublishedAt) : undefined
    })),
    publishedAt: publication ? toIso(publication.publishedAt) : undefined
  };
}

function mapApiToken(record: any): ApiTokenRecord {
  return {
    id: record.id,
    workspaceId: record.workspaceId,
    name: record.name,
    prefix: record.prefix,
    scopes: Array.isArray(record.scopes) ? record.scopes.map(String) : [],
    isActive: record.isActive,
    lastUsedAt: record.lastUsedAt ? toIso(record.lastUsedAt) : undefined,
    createdAt: toIso(record.createdAt),
    updatedAt: toIso(record.updatedAt)
  };
}

export function createPrismaCmsRepository(): CmsRepository {
  const database = db;

  return {
    async listAuditLogs(input: ListAuditLogsInput) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const records = await database.auditLog.findMany({
        where: {
          workspaceId: resolvedWorkspaceId,
          ...(input.action ? { action: input.action } : {}),
          ...(input.targetType ? { targetType: input.targetType } : {}),
          ...(input.actorId ? { actorId: input.actorId } : {})
        },
        orderBy: {
          createdAt: "desc"
        }
      });

      return records.map(
        (record) =>
          ({
            id: record.id,
            workspaceId: record.workspaceId,
            actorId: record.actorId ?? undefined,
            action: record.action,
            targetType: record.targetType,
            targetId: record.targetId ?? undefined,
            metadata: record.metadata ? asRecord(record.metadata) : undefined,
            createdAt: toIso(record.createdAt)
          }) satisfies AuditLogRecord
      );
    },
    async listContentTypes(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.contentType.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        include: {
          fields: {
            orderBy: {
              createdAt: "asc"
            }
          }
        },
        orderBy: {
          name: "asc"
        }
      });

      return records.map((record) => mapContentTypeWithFields(record));
    },
    async createContentType(input: ContentTypeInput) {
      const parsed = createContentTypeInputSchema.parse(input);
      const workspaceId = await resolveWorkspaceId(database, parsed.workspaceId);

      const record = await database.contentType.create({
        data: {
          workspaceId,
          name: parsed.name,
          slug: parsed.slug,
          description: parsed.description,
          supportsDraftPublish: parsed.supportsDraftPublish,
          isSystem: parsed.isSystem,
          fields: {
            create: parsed.fields.map((field) => ({
              workspaceId,
              name: field.name,
              slug: field.slug,
              type: field.type.toUpperCase() as never,
              required: field.required ?? false,
              localized: field.localized ?? false,
              aiEnabled: field.aiEnabled ?? false
            }))
          }
        },
        include: {
          fields: true
        }
      });

      return mapContentTypeWithFields(record);
    },
    async listEntries(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.entry.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        include: {
          contentType: true,
          currentRevision: true,
          revisions: {
            orderBy: {
              revisionNumber: "desc"
            }
          },
          publications: {
            orderBy: {
              publishedAt: "desc"
            }
          }
        },
        orderBy: {
          updatedAt: "desc"
        }
      });

      return records
        .filter(
          (
            record
          ): record is typeof record & {
            currentRevision: NonNullable<typeof record.currentRevision>;
          } => record.currentRevision !== null
        )
        .map((record) =>
          mapEntry(record)
        );
    },
    async createEntry(input: EntryInput) {
      const parsed = createEntryInputSchema.parse(input);
      const workspaceId = await resolveWorkspaceId(database, parsed.workspaceId);
      const contentType = await database.contentType.findFirst({
        where: {
          workspaceId,
          slug: parsed.contentTypeSlug
        },
        include: {
          fields: {
            select: {
              slug: true,
              localized: true
            }
          }
        }
      });

      if (!contentType) {
        throw new Error(`Content type ${parsed.contentTypeSlug} not found`);
      }

      const values = parsed.values as Prisma.InputJsonValue;

      return db.$transaction(async (tx: Prisma.TransactionClient) => {
        const entry = await tx.entry.create({
          data: {
            workspaceId,
            contentTypeId: contentType.id,
            slug: parsed.slug,
            title: parsed.title
          }
        });

        const revision = await tx.entryRevision.create({
          data: {
            workspaceId,
            entryId: entry.id,
            revisionNumber: 1,
            state: "DRAFT",
            data: values
          }
        });

        await tx.entry.update({
          where: { id: entry.id },
          data: {
            currentRevisionId: revision.id
          }
        });

        const fieldValues = flattenFieldValues(
          workspaceId,
          entry.id,
          parsed.values,
          contentType.fields
        );

        if (fieldValues.length > 0) {
          await tx.entryFieldValue.createMany({
            data: fieldValues
          });
        }

        return mapEntry(await getEntryOrThrow(tx, workspaceId, entry.id));
      });
    },
    async updateEntry(input: UpdateEntryInput) {
      return db.$transaction(async (tx: Prisma.TransactionClient) => {
        const workspaceId = await resolveWorkspaceId(tx, input.workspaceId);
        const entry = await getEntryOrThrow(tx, workspaceId, input.entryId);
        const currentRevision = entry.currentRevision!;
        const nextValues = {
          ...asRecord(currentRevision.data),
          ...input.values
        } as EntryValues;

        const revision = await tx.entryRevision.create({
          data: {
            workspaceId,
            entryId: entry.id,
            revisionNumber: entry.revisions[0]?.revisionNumber
              ? entry.revisions[0].revisionNumber + 1
              : 1,
            state: "DRAFT",
            data: nextValues as Prisma.InputJsonValue,
            createdById: input.actorId
          }
        });

        await tx.entry.update({
          where: {
            id: entry.id
          },
          data: {
            slug: input.slug ?? entry.slug,
            title: input.title ?? entry.title,
            currentRevisionId: revision.id
          }
        });

        await tx.entryFieldValue.deleteMany({
          where: {
            entryId: entry.id
          }
        });

        const fieldValues = flattenFieldValues(
          workspaceId,
          entry.id,
          nextValues,
          entry.contentType.fields
        );

        if (fieldValues.length > 0) {
          await tx.entryFieldValue.createMany({
            data: fieldValues
          });
        }

        return mapEntry(await getEntryOrThrow(tx, workspaceId, entry.id));
      });
    },
    async transitionEntry(input: TransitionEntryInput) {
      return db.$transaction(async (tx: Prisma.TransactionClient) => {
        const workspaceId = await resolveWorkspaceId(tx, input.workspaceId);
        const entry = await getEntryOrThrow(tx, workspaceId, input.entryId);
        const currentRevision = entry.currentRevision!;

        if (input.action === "rollback") {
          throw new Error("Rollback must be handled by rollbackEntryPublication");
        }

        const nextState = transitionPublicationState({
          currentState: toEntryState(currentRevision.state),
          action: input.action
        });

        await tx.entryRevision.update({
          where: {
            id: currentRevision.id
          },
          data: {
            state: nextState.toUpperCase() as never
          }
        });

        if (input.action === "publish") {
          await tx.entryPublication.updateMany({
            where: {
              entryId: entry.id,
              unpublishedAt: null
            },
            data: {
              unpublishedAt: new Date()
            }
          });

          await tx.entryPublication.create({
            data: {
              workspaceId,
              entryId: entry.id,
              revisionId: currentRevision.id
            }
          });
        }

        if (input.action === "archive") {
          await tx.entryPublication.updateMany({
            where: {
              entryId: entry.id,
              unpublishedAt: null
            },
            data: {
              unpublishedAt: new Date()
            }
          });
        }

        return mapEntry(await getEntryOrThrow(tx, workspaceId, entry.id));
      });
    },
    async rollbackEntryPublication(input) {
      return db.$transaction(async (tx: Prisma.TransactionClient) => {
        const workspaceId = await resolveWorkspaceId(tx, input.workspaceId);
        const entry = await getEntryOrThrow(tx, workspaceId, input.entryId);
        const currentRevision = entry.currentRevision;

        if (!currentRevision) {
          throw new Error("Entry has no current revision");
        }

        const currentIndex = entry.revisions.findIndex(
          (revision) => revision.id === currentRevision.id
        );
        const targetRevision = currentIndex >= 0 ? entry.revisions[currentIndex + 1] : null;

        if (!targetRevision) {
          throw new Error("No previous revision available for rollback");
        }

        await tx.entryPublication.updateMany({
          where: {
            entryId: entry.id,
            unpublishedAt: null
          },
          data: {
            unpublishedAt: new Date()
          }
        });

        if (targetRevision.state === "PUBLISHED") {
          await tx.entryPublication.create({
            data: {
              workspaceId,
              entryId: entry.id,
              revisionId: targetRevision.id
            }
          });
        }

        await tx.entry.update({
          where: {
            id: entry.id
          },
          data: {
            currentRevisionId: targetRevision.id
          }
        });

        return mapEntry(await getEntryOrThrow(tx, workspaceId, entry.id));
      });
    },
    async listPublishedPostsByWorkspaceSlug(workspaceSlug, locale) {
      const records = await database.entry.findMany({
        where: {
          workspace: {
            slug: workspaceSlug
          },
          contentType: {
            slug: "posts"
          },
          publications: {
            some: {
              unpublishedAt: null
            }
          }
        },
        include: {
          publications: {
            where: {
              unpublishedAt: null
            },
            orderBy: {
              publishedAt: "desc"
            },
            take: 1,
            include: {
              revision: true
            }
          }
        },
        orderBy: {
          updatedAt: "desc"
        }
      });

      return records.flatMap((record) => {
        const publication = record.publications[0];

        if (!publication || !record.slug) {
          return [];
        }

        const values = asRecord(publication.revision.data);
        const title = resolveLocalizedString(values.title, locale) || record.title;

        if (!title) {
          return [];
        }

        return [
          {
            id: record.id,
            slug: record.slug,
            title,
            excerpt: buildExcerpt(values, locale),
            publishedAt: toIso(publication.publishedAt)
          } satisfies PublishedPost
        ];
      });
    },
    async getPublishedPageBySlug(workspaceSlug, slug, locale) {
      const record = await database.entry.findFirst({
        where: {
          workspace: {
            slug: workspaceSlug
          },
          contentType: {
            slug: "pages"
          },
          slug,
          publications: {
            some: {
              unpublishedAt: null
            }
          }
        },
        include: {
          publications: {
            where: {
              unpublishedAt: null
            },
            orderBy: {
              publishedAt: "desc"
            },
            take: 1,
            include: {
              revision: true
            }
          }
        }
      });

      if (!record) {
        return null;
      }

      const publication = record.publications[0];

      if (!publication) {
        return null;
      }

      const values = asRecord(publication.revision.data);
      const title = resolveLocalizedString(values.title, locale) || record.title;

      if (!title) {
        return null;
      }

      return {
        id: record.id,
        slug: record.slug ?? slug,
        title,
        excerpt: buildExcerpt(values, locale),
        body: resolveLocalizedString(values.body, locale),
        publishedAt: toIso(publication.publishedAt)
      } satisfies PublishedPage;
    },
    async getPublishedNavigationByKey(workspaceSlug, key, locale) {
      const record = await database.entry.findFirst({
        where: {
          workspace: {
            slug: workspaceSlug
          },
          contentType: {
            slug: "navigation"
          },
          slug: key,
          publications: {
            some: {
              unpublishedAt: null
            }
          }
        },
        include: {
          publications: {
            where: {
              unpublishedAt: null
            },
            orderBy: {
              publishedAt: "desc"
            },
            take: 1,
            include: {
              revision: true
            }
          }
        }
      });

      if (!record) {
        return null;
      }

      const publication = record.publications[0];

      if (!publication) {
        return null;
      }

      const values = asRecord(publication.revision.data);
      const items = resolveLocalizedItems(values.items, locale)
            .filter(
              (item): item is { href: string; label: string } =>
                typeof item === "object" &&
                item !== null &&
                "href" in item &&
                typeof item.href === "string" &&
                "label" in item &&
                typeof item.label === "string"
            )
            .map((item) => ({
              href: item.href,
              label: item.label
            }));

      return {
        key,
        label: resolveLocalizedString(values.label, locale) || record.title || "Navigation",
        items
      } satisfies PublishedNavigation;
    },
    async getPreviewEntry(workspaceSlug, entryId) {
      const record = await database.entry.findFirst({
        where: {
          id: entryId,
          workspace: {
            slug: workspaceSlug
          }
        },
        include: {
          contentType: true,
          currentRevision: true
        }
      });

      if (!record || !record.currentRevision) {
        return null;
      }

      const values = asRecord(record.currentRevision.data);

      return {
        id: record.id,
        slug: record.slug ?? undefined,
        title: record.title ?? undefined,
        body: resolveLocalizedString(values.body) || undefined,
        status: toEntryState(record.currentRevision.state),
        type: record.contentType.slug,
        values
      } satisfies PreviewEntry;
    },
    async listMediaAssets(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.mediaAsset.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        orderBy: {
          createdAt: "desc"
        }
      });

      return records.map(
        (record) =>
          ({
            id: record.id,
            workspaceId: record.workspaceId,
            filename: record.filename,
            storageKey: record.storageKey,
            url: record.url,
            mimeType: record.mimeType,
            size: record.size,
            title: record.title ?? undefined,
            altText: record.altText ?? undefined,
            createdAt: toIso(record.createdAt),
            updatedAt: toIso(record.updatedAt)
          }) satisfies MediaAssetRecord
      );
    },
    async createMediaAsset(input: CreateMediaAssetInput) {
      const workspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const record = await database.mediaAsset.create({
        data: {
          ...input,
          workspaceId
        }
      });

      return {
        id: record.id,
        workspaceId: record.workspaceId,
        filename: record.filename,
        storageKey: record.storageKey,
        url: record.url,
        mimeType: record.mimeType,
        size: record.size,
        title: record.title ?? undefined,
        altText: record.altText ?? undefined,
        createdAt: toIso(record.createdAt),
        updatedAt: toIso(record.updatedAt)
      } satisfies MediaAssetRecord;
    },
    async searchWorkspaceContent(workspaceId, query) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const normalizedQuery = normalizeSearchQuery(query);

      if (!normalizedQuery) {
        return [];
      }

      const [entries, mediaAssets] = await Promise.all([
        database.entry.findMany({
          where: {
            workspaceId: resolvedWorkspaceId
          },
          include: {
            contentType: true
          },
          orderBy: {
            updatedAt: "desc"
          }
        }),
        database.mediaAsset.findMany({
          where: {
            workspaceId: resolvedWorkspaceId
          },
          orderBy: {
            updatedAt: "desc"
          }
        })
      ]);

      const entryResults = entries
        .filter(
          (record) =>
            includesQuery(record.title ?? undefined, normalizedQuery) ||
            includesQuery(record.slug ?? undefined, normalizedQuery) ||
            includesQuery(record.contentType.slug, normalizedQuery)
        )
        .map((record) => mapEntrySearchResult(record));

      const mediaResults = mediaAssets
        .filter(
          (record) =>
            includesQuery(record.filename, normalizedQuery) ||
            includesQuery(record.title ?? undefined, normalizedQuery) ||
            includesQuery(record.altText ?? undefined, normalizedQuery)
        )
        .map((record) => mapMediaSearchResult(record));

      return [...entryResults, ...mediaResults].sort(compareSearchResults);
    },
    async listApiTokens(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.apiToken.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        orderBy: { createdAt: "desc" }
      });

      return records.map(mapApiToken);
    },
    async createApiToken(input: CreateApiTokenInput) {
      const workspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const record = await database.apiToken.create({
        data: {
          workspaceId,
          name: input.name,
          prefix: input.prefix,
          tokenHash: input.tokenHash,
          scopes: input.scopes,
          isActive: input.isActive
        }
      });

      return mapApiToken(record);
    },
    async findApiTokenByHash(tokenHash: string) {
      const record = await database.apiToken.findUnique({
        where: { tokenHash }
      });

      return record ? mapApiToken(record) : null;
    },
    async touchApiToken(id: string) {
      const record = await database.apiToken.update({
        where: { id },
        data: { lastUsedAt: new Date() }
      }).catch(() => null);

      return record ? mapApiToken(record) : null;
    },
    async listWebhooks(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.webhookEndpoint.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        orderBy: {
          createdAt: "desc"
        }
      });

      return records.map(
        (record) =>
          ({
            id: record.id,
            workspaceId: record.workspaceId,
            name: record.name,
            eventName: record.eventName,
            targetUrl: record.targetUrl,
            secret: record.secret ?? undefined,
            isActive: record.isActive,
            createdAt: toIso(record.createdAt),
            updatedAt: toIso(record.updatedAt)
          }) satisfies WebhookRecord
      );
    },
    async listWebhookDeliveries(workspaceId, webhookId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.webhookDelivery.findMany({
        where: {
          workspaceId: resolvedWorkspaceId,
          ...(webhookId ? { webhookId } : {})
        },
        orderBy: { createdAt: "desc" },
        take: 50
      });

      return records.map(
        (record) =>
          ({
            id: record.id,
            workspaceId: record.workspaceId,
            webhookId: record.webhookId,
            eventName: record.eventName,
            payload: asRecord(record.payload),
            attempt: record.attempt,
            status: record.status,
            responseStatus: record.responseStatus ?? undefined,
            responseBody: record.responseBody ?? undefined,
            nextRetryAt: record.nextRetryAt ? toIso(record.nextRetryAt) : undefined,
            deliveredAt: record.deliveredAt ? toIso(record.deliveredAt) : undefined,
            createdAt: toIso(record.createdAt),
            updatedAt: toIso(record.updatedAt)
          }) satisfies WebhookDeliveryRecord
      );
    },
    async createWebhook(input: CreateWebhookInput) {
      const workspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const record = await database.webhookEndpoint.create({
        data: {
          ...input,
          workspaceId
        }
      });

      return {
        id: record.id,
        workspaceId: record.workspaceId,
        name: record.name,
        eventName: record.eventName,
        targetUrl: record.targetUrl,
        secret: record.secret ?? undefined,
        isActive: record.isActive,
        createdAt: toIso(record.createdAt),
        updatedAt: toIso(record.updatedAt)
      } satisfies WebhookRecord;
    },
    async createWebhookDelivery(input: CreateWebhookDeliveryInput) {
      const workspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const record = await database.webhookDelivery.create({
        data: {
          workspaceId,
          webhookId: input.webhookId,
          eventName: input.eventName,
          payload: input.payload as Prisma.InputJsonValue,
          attempt: input.attempt,
          status: input.status,
          responseStatus: input.responseStatus,
          responseBody: input.responseBody,
          nextRetryAt: input.nextRetryAt ? new Date(input.nextRetryAt) : undefined,
          deliveredAt: input.deliveredAt ? new Date(input.deliveredAt) : undefined
        }
      });

      return {
        id: record.id,
        workspaceId: record.workspaceId,
        webhookId: record.webhookId,
        eventName: record.eventName,
        payload: asRecord(record.payload),
        attempt: record.attempt,
        status: record.status,
        responseStatus: record.responseStatus ?? undefined,
        responseBody: record.responseBody ?? undefined,
        nextRetryAt: record.nextRetryAt ? toIso(record.nextRetryAt) : undefined,
        deliveredAt: record.deliveredAt ? toIso(record.deliveredAt) : undefined,
        createdAt: toIso(record.createdAt),
        updatedAt: toIso(record.updatedAt)
      } satisfies WebhookDeliveryRecord;
    },
    async updateWebhookDelivery(input: UpdateWebhookDeliveryInput) {
      const record = await database.webhookDelivery
        .update({
          where: { id: input.id },
          data: {
            attempt: input.attempt,
            status: input.status,
            responseStatus: input.responseStatus,
            responseBody: input.responseBody,
            nextRetryAt:
              input.nextRetryAt === undefined
                ? undefined
                : input.nextRetryAt
                  ? new Date(input.nextRetryAt)
                  : null,
            deliveredAt:
              input.deliveredAt === undefined
                ? undefined
                : input.deliveredAt
                  ? new Date(input.deliveredAt)
                  : null
          }
        })
        .catch(() => null);

      if (!record) {
        return null;
      }

      return {
        id: record.id,
        workspaceId: record.workspaceId,
        webhookId: record.webhookId,
        eventName: record.eventName,
        payload: asRecord(record.payload),
        attempt: record.attempt,
        status: record.status,
        responseStatus: record.responseStatus ?? undefined,
        responseBody: record.responseBody ?? undefined,
        nextRetryAt: record.nextRetryAt ? toIso(record.nextRetryAt) : undefined,
        deliveredAt: record.deliveredAt ? toIso(record.deliveredAt) : undefined,
        createdAt: toIso(record.createdAt),
        updatedAt: toIso(record.updatedAt)
      } satisfies WebhookDeliveryRecord;
    },
    async listAiGenerations(workspaceId) {
      const resolvedWorkspaceId = await resolveWorkspaceId(database, workspaceId);
      const records = await database.aiGeneration.findMany({
        where: { workspaceId: resolvedWorkspaceId },
        orderBy: {
          createdAt: "desc"
        }
      });

      return records.map(
        (record) =>
          ({
            id: record.id,
            workspaceId: record.workspaceId,
            entryId: record.entryId ?? undefined,
            kind: record.kind.toLowerCase() as AiGenerationRecord["kind"],
            fieldName: record.fieldName ?? undefined,
            provider: record.provider,
            prompt: record.prompt ?? undefined,
            input: asRecord(record.input),
            output: asRecord(record.output),
            accepted: record.accepted,
            createdAt: toIso(record.createdAt),
            updatedAt: toIso(record.updatedAt)
          }) satisfies AiGenerationRecord
      );
    },
    async createAiGeneration(input: CreateAiGenerationInput) {
      const workspaceId = await resolveWorkspaceId(database, input.workspaceId);
      const record = await database.aiGeneration.create({
        data: {
          workspaceId,
          entryId: input.entryId,
          kind: input.kind.toUpperCase() as never,
          fieldName: input.fieldName,
          provider: input.provider,
          prompt: input.prompt,
          input: input.input as Prisma.InputJsonValue | undefined,
          output: input.output as Prisma.InputJsonValue | undefined,
          accepted: input.accepted
        }
      });

      return {
        id: record.id,
        workspaceId: record.workspaceId,
        entryId: record.entryId ?? undefined,
        kind: record.kind.toLowerCase() as AiGenerationRecord["kind"],
        fieldName: record.fieldName ?? undefined,
        provider: record.provider,
        prompt: record.prompt ?? undefined,
        input: asRecord(record.input),
        output: asRecord(record.output),
        accepted: record.accepted,
        createdAt: toIso(record.createdAt),
        updatedAt: toIso(record.updatedAt)
      } satisfies AiGenerationRecord;
    }
  };
}
