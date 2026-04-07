import { PrismaClient, type Prisma } from "@prisma/client";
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

function buildExcerpt(values: Record<string, unknown>) {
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
      contentType: true,
      currentRevision: true,
      revisions: {
        orderBy: {
          revisionNumber: "desc"
        }
      },
      publications: {
        where: {
          unpublishedAt: null
        },
        orderBy: {
          publishedAt: "desc"
        },
        take: 1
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
  const publication = record.publications[0] ?? null;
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
    publishedAt: publication ? toIso(publication.publishedAt) : undefined
  };
}

export function createPrismaCmsRepository(): CmsRepository {
  const database = db;

  return {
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
          publications: {
            where: {
              unpublishedAt: null
            },
            orderBy: {
              publishedAt: "desc"
            },
            take: 1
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
          mapEntry({
            ...record,
            revisions: []
          })
        );
    },
    async createEntry(input: EntryInput) {
      const parsed = createEntryInputSchema.parse(input);
      const workspaceId = await resolveWorkspaceId(database, parsed.workspaceId);
      const contentType = await database.contentType.findFirst({
        where: {
          workspaceId,
          slug: parsed.contentTypeSlug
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

        const fieldValues = Object.entries(parsed.values).map(([fieldSlug, value]) => ({
          workspaceId,
          entryId: entry.id,
          fieldSlug,
          value: value as Prisma.InputJsonValue
        }));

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

        const fieldValues = Object.entries(nextValues).map(([fieldSlug, value]) => ({
          workspaceId,
          entryId: entry.id,
          fieldSlug,
          value: value as Prisma.InputJsonValue
        }));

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
    async listPublishedPostsByWorkspaceSlug(workspaceSlug) {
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

        if (!publication || !record.slug || !record.title) {
          return [];
        }

        const values = asRecord(publication.revision.data);

        return [
          {
            id: record.id,
            slug: record.slug,
            title: record.title,
            excerpt: buildExcerpt(values),
            publishedAt: toIso(publication.publishedAt)
          } satisfies PublishedPost
        ];
      });
    },
    async getPublishedPageBySlug(workspaceSlug, slug) {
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

      if (!record || !record.title) {
        return null;
      }

      const publication = record.publications[0];

      if (!publication) {
        return null;
      }

      const values = asRecord(publication.revision.data);

      return {
        id: record.id,
        slug: record.slug ?? slug,
        title: record.title,
        excerpt: buildExcerpt(values),
        body: typeof values.body === "string" ? values.body : "",
        publishedAt: toIso(publication.publishedAt)
      } satisfies PublishedPage;
    },
    async getPublishedNavigationByKey(workspaceSlug, key) {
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
      const items = Array.isArray(values.items)
        ? values.items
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
            }))
        : [];

      return {
        key,
        label: typeof values.label === "string" ? values.label : record.title ?? "Navigation",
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
        body: typeof values.body === "string" ? values.body : undefined,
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
          nextRetryAt: input.nextRetryAt ? new Date(input.nextRetryAt) : undefined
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
        nextRetryAt: record.nextRetryAt ? toIso(record.nextRetryAt) : undefined,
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
