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
    "archive",
    "restore"
  ])
});

export const createWebhookInputSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  eventName: z.string().min(1),
  targetUrl: z.string().url(),
  secret: z.string().optional(),
  isActive: z.boolean().default(true)
});

export async function listContentTypes(
  repository: CmsRepository,
  workspaceId: string
) {
  return repository.listContentTypes(workspaceId);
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
  return repository.transitionEntry(transitionEntryInputSchema.parse(input));
}

export async function listPublishedPostsByWorkspaceSlug(
  repository: CmsRepository,
  workspaceSlug: string
) {
  return repository.listPublishedPostsByWorkspaceSlug(workspaceSlug);
}

export async function getPublishedPageBySlug(
  repository: CmsRepository,
  workspaceSlug: string,
  slug: string
) {
  return repository.getPublishedPageBySlug(workspaceSlug, slug);
}

export async function getPublishedNavigationByKey(
  repository: CmsRepository,
  workspaceSlug: string,
  key: string
) {
  return repository.getPublishedNavigationByKey(workspaceSlug, key);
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

  return repository.createWebhookDelivery({
    workspaceId: parsed.workspaceId,
    webhookId: delivery.webhookId,
    eventName: delivery.eventName,
    payload: delivery.payload,
    attempt: delivery.attempt,
    status: "queued",
    nextRetryAt: new Date(Date.now() + delivery.nextRetryDelayMs).toISOString()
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
