import type {
  AiGenerationRecord,
  ContentTypeInput,
  ContentTypeRecord,
  EntryInput,
  EntryRecord,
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

export type CreateMediaAssetInput = Omit<MediaAssetRecord, "id" | "createdAt" | "updatedAt">;

export type CreateWebhookInput = Omit<WebhookRecord, "id" | "createdAt" | "updatedAt">;

export type CreateWebhookDeliveryInput = Omit<
  WebhookDeliveryRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type CreateAiGenerationInput = Omit<AiGenerationRecord, "id" | "createdAt" | "updatedAt">;

export type CmsRepository = {
  listContentTypes(workspaceId: string): Promise<ContentTypeRecord[]>;
  createContentType(input: ContentTypeInput): Promise<ContentTypeRecord>;
  listEntries(workspaceId: string): Promise<EntryRecord[]>;
  createEntry(input: EntryInput): Promise<EntryRecord>;
  updateEntry(input: UpdateEntryInput): Promise<EntryRecord>;
  transitionEntry(input: TransitionEntryInput): Promise<EntryRecord>;
  listPublishedPostsByWorkspaceSlug(workspaceSlug: string): Promise<PublishedPost[]>;
  getPublishedPageBySlug(workspaceSlug: string, slug: string): Promise<PublishedPage | null>;
  getPublishedNavigationByKey(
    workspaceSlug: string,
    key: string
  ): Promise<PublishedNavigation | null>;
  getPreviewEntry(workspaceSlug: string, entryId: string): Promise<PreviewEntry | null>;
  listMediaAssets(workspaceId: string): Promise<MediaAssetRecord[]>;
  createMediaAsset(input: CreateMediaAssetInput): Promise<MediaAssetRecord>;
  listWebhooks(workspaceId: string): Promise<WebhookRecord[]>;
  createWebhook(input: CreateWebhookInput): Promise<WebhookRecord>;
  createWebhookDelivery(input: CreateWebhookDeliveryInput): Promise<WebhookDeliveryRecord>;
  listAiGenerations(workspaceId: string): Promise<AiGenerationRecord[]>;
  createAiGeneration(input: CreateAiGenerationInput): Promise<AiGenerationRecord>;
};
