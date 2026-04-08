import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { createContentTypeInputSchema } from "../content-types/create-content-type";
import { createEntryInputSchema } from "../entries/create-entry";
import { buildWebhookDelivery } from "../webhooks/build-delivery";
import type { MediaStorageAdapter } from "../media/storage-adapter";
import type {
  CmsRepository,
  CreateAiGenerationInput,
  CreateWebhookInput
} from "./repository";

function isFileLike(
  value: unknown
): value is Blob & { name?: string; type?: string; size?: number } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === "function"
  );
}

export const updateEntryInputSchema = z.object({
  workspaceId: z.string().min(1),
  entryId: z.string().min(1),
  slug: z.string().optional(),
  title: z.string().optional(),
  actorId: z.string().optional(),
  values: z.record(z.string(), z.unknown()).default({})
});

export const transitionEntryInputSchema = z.object({
  workspaceId: z.string().min(1),
  entryId: z.string().min(1),
  action: z.enum([
    "submit_review",
    "approve",
    "reject",
    "publish",
    "rollback",
    "archive",
    "restore"
  ])
});

export const listAuditLogsInputSchema = z.object({
  workspaceId: z.string().min(1),
  action: z.string().min(1).optional(),
  targetType: z.string().min(1).optional(),
  actorId: z.string().min(1).optional()
});

export const createWebhookInputSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  eventName: z.string().min(1),
  targetUrl: z.string().url(),
  secret: z.string().optional(),
  isActive: z.boolean().default(true)
});

export const createApiTokenInputSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  scopes: z.array(z.string().min(1)).default(["read:*"]),
  isActive: z.boolean().default(true)
});

function hashApiToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function buildPlainTextApiToken(prefix: string) {
  return `wacms_${prefix}.${randomBytes(24).toString("hex")}`;
}

export async function listContentTypes(
  repository: CmsRepository,
  workspaceId: string
) {
  return repository.listContentTypes(workspaceId);
}

export async function listAuditLogs(repository: CmsRepository, input: unknown) {
  return repository.listAuditLogs(listAuditLogsInputSchema.parse(input));
}

export async function createContentType(
  repository: CmsRepository,
  input: unknown
) {
  return repository.createContentType(createContentTypeInputSchema.parse(input));
}

export async function listEntries(repository: CmsRepository, workspaceId: string) {
  return repository.listEntries(workspaceId);
}

export async function createEntry(repository: CmsRepository, input: unknown) {
  return repository.createEntry(createEntryInputSchema.parse(input));
}

export async function updateEntry(repository: CmsRepository, input: unknown) {
  return repository.updateEntry(updateEntryInputSchema.parse(input));
}

export async function transitionEntry(repository: CmsRepository, input: unknown) {
  const parsed = transitionEntryInputSchema.parse(input);

  if (parsed.action === "rollback") {
    return repository.rollbackEntryPublication({
      workspaceId: parsed.workspaceId,
      entryId: parsed.entryId
    });
  }

  return repository.transitionEntry(parsed);
}

export async function listPublishedPostsByWorkspaceSlug(
  repository: CmsRepository,
  workspaceSlug: string,
  locale?: string
) {
  return repository.listPublishedPostsByWorkspaceSlug(workspaceSlug, locale);
}

export async function getPublishedPageBySlug(
  repository: CmsRepository,
  workspaceSlug: string,
  slug: string,
  locale?: string
) {
  return repository.getPublishedPageBySlug(workspaceSlug, slug, locale);
}

export async function getPublishedNavigationByKey(
  repository: CmsRepository,
  workspaceSlug: string,
  key: string,
  locale?: string
) {
  return repository.getPublishedNavigationByKey(workspaceSlug, key, locale);
}

export async function getPreviewEntry(
  repository: CmsRepository,
  workspaceSlug: string,
  entryId: string
) {
  return repository.getPreviewEntry(workspaceSlug, entryId);
}

export async function listMediaAssets(
  repository: CmsRepository,
  workspaceId: string
) {
  return repository.listMediaAssets(workspaceId);
}

export const searchWorkspaceContentInputSchema = z.object({
  workspaceId: z.string().min(1),
  query: z.string().default("")
});

export async function searchWorkspaceContent(
  repository: CmsRepository,
  input: unknown
) {
  const parsed = searchWorkspaceContentInputSchema.parse(input);
  return repository.searchWorkspaceContent(parsed.workspaceId, parsed.query);
}

export async function listApiTokens(
  repository: CmsRepository,
  workspaceId: string
) {
  return repository.listApiTokens(workspaceId);
}

export async function createApiToken(
  repository: CmsRepository,
  input: unknown
) {
  const parsed = createApiTokenInputSchema.parse(input);
  const prefix = randomBytes(4).toString("hex");
  const token = buildPlainTextApiToken(prefix);
  const record = await repository.createApiToken({
    workspaceId: parsed.workspaceId,
    name: parsed.name,
    scopes: parsed.scopes,
    isActive: parsed.isActive,
    prefix,
    tokenHash: hashApiToken(token)
  });

  return {
    ...record,
    token
  };
}

export async function authenticateApiToken(
  repository: CmsRepository,
  input: {
    token: string;
    requiredScope?: string;
  }
) {
  const record = await repository.findApiTokenByHash(hashApiToken(input.token));

  if (!record || !record.isActive) {
    return null;
  }

  if (
    input.requiredScope &&
    !record.scopes.includes("read:*") &&
    !record.scopes.includes(input.requiredScope)
  ) {
    return null;
  }

  const touched = await repository.touchApiToken(record.id);
  return touched ?? record;
}

export async function createMediaAsset(
  repository: CmsRepository,
  storage: MediaStorageAdapter,
  input: unknown
) {
  const parsed = z
    .object({
      workspaceId: z.string().min(1),
      file: z.any(),
      title: z.string().optional(),
      altText: z.string().optional()
    })
    .parse(input);

  if (!isFileLike(parsed.file)) {
    throw new Error("file is required");
  }

  const filename = parsed.file.name || "upload.bin";
  const mimeType = parsed.file.type || "application/octet-stream";
  const storageUpload = await storage.upload({
    workspaceId: parsed.workspaceId,
    filename,
    mimeType,
    size: parsed.file.size,
    file: parsed.file
  });

  return repository.createMediaAsset({
    workspaceId: parsed.workspaceId,
    filename,
    storageKey: storageUpload.storageKey,
    url: storageUpload.url,
    mimeType,
    size: storageUpload.size,
    title: parsed.title,
    altText: parsed.altText
  });
}

export async function listWebhooks(repository: CmsRepository, workspaceId: string) {
  return repository.listWebhooks(workspaceId);
}

export async function listWebhookDeliveries(
  repository: CmsRepository,
  workspaceId: string,
  webhookId?: string
) {
  return repository.listWebhookDeliveries(workspaceId, webhookId);
}

export async function createWebhook(
  repository: CmsRepository,
  input: unknown
) {
  return repository.createWebhook(createWebhookInputSchema.parse(input) as CreateWebhookInput);
}

export async function queueWebhookDelivery(
  repository: CmsRepository,
  input: unknown
) {
  const parsed = z
    .object({
      workspaceId: z.string().min(1),
      webhookId: z.string().min(1),
      eventName: z.string().min(1),
      payload: z.record(z.string(), z.unknown()),
      attempt: z.number().int().positive().optional()
    })
    .parse(input);

  const delivery = buildWebhookDelivery({
    webhookId: parsed.webhookId,
    eventName: parsed.eventName,
    payload: parsed.payload,
    attempt: parsed.attempt
  });
  const nextRetryAt =
    delivery.attempt > 1
      ? new Date(Date.now() + delivery.nextRetryDelayMs).toISOString()
      : undefined;

  return repository.createWebhookDelivery({
    workspaceId: parsed.workspaceId,
    webhookId: delivery.webhookId,
    eventName: delivery.eventName,
    payload: delivery.payload,
    attempt: delivery.attempt,
    status: "queued",
    nextRetryAt
  });
}

export async function listAiGenerations(
  repository: CmsRepository,
  workspaceId: string
) {
  return repository.listAiGenerations(workspaceId);
}

export async function createAiGeneration(
  repository: CmsRepository,
  input: CreateAiGenerationInput
) {
  return repository.createAiGeneration(input);
}
