import type {
  AuditLogRecord,
  AiGenerationRecord,
  ApiTokenRecord,
  CmsSearchResultRecord,
  ContentTypeInput,
  ContentTypeRecord,
  EntryInput,
  EntryRecord,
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

export type CreateApiTokenInput = Omit<
  ApiTokenRecord,
  "id" | "createdAt" | "updatedAt" | "lastUsedAt" | "token"
> & {
  tokenHash: string;
};

export type CreateMediaAssetInput = Omit<MediaAssetRecord, "id" | "createdAt" | "updatedAt">;

export type CreateWebhookInput = Omit<WebhookRecord, "id" | "createdAt" | "updatedAt">;

export type CreateWebhookDeliveryInput = Omit<
  WebhookDeliveryRecord,
  "id" | "createdAt" | "updatedAt"
>;

export type UpdateWebhookDeliveryInput = Pick<WebhookDeliveryRecord, "id"> &
  Partial<
    Omit<
      WebhookDeliveryRecord,
      "id" | "workspaceId" | "webhookId" | "eventName" | "payload" | "createdAt" | "updatedAt"
    >
  >;

export type CreateAiGenerationInput = Omit<AiGenerationRecord, "id" | "createdAt" | "updatedAt">;

export type CmsRepository = {
  listAuditLogs(input: ListAuditLogsInput): Promise<AuditLogRecord[]>;
  listContentTypes(workspaceId: string): Promise<ContentTypeRecord[]>;
  createContentType(input: ContentTypeInput): Promise<ContentTypeRecord>;
  listEntries(workspaceId: string): Promise<EntryRecord[]>;
  createEntry(input: EntryInput): Promise<EntryRecord>;
  updateEntry(input: UpdateEntryInput): Promise<EntryRecord>;
  transitionEntry(input: TransitionEntryInput): Promise<EntryRecord>;
  rollbackEntryPublication(input: {
    workspaceId: string;
    entryId: string;
  }): Promise<EntryRecord>;
  listPublishedPostsByWorkspaceSlug(
    workspaceSlug: string,
    locale?: string
  ): Promise<PublishedPost[]>;
  getPublishedPageBySlug(
    workspaceSlug: string,
    slug: string,
    locale?: string
  ): Promise<PublishedPage | null>;
  getPublishedNavigationByKey(
    workspaceSlug: string,
    key: string,
    locale?: string
  ): Promise<PublishedNavigation | null>;
  getPreviewEntry(workspaceSlug: string, entryId: string): Promise<PreviewEntry | null>;
  listMediaAssets(workspaceId: string): Promise<MediaAssetRecord[]>;
  createMediaAsset(input: CreateMediaAssetInput): Promise<MediaAssetRecord>;
  searchWorkspaceContent(
    workspaceId: string,
    query: string
  ): Promise<CmsSearchResultRecord[]>;
  listApiTokens(workspaceId: string): Promise<ApiTokenRecord[]>;
  createApiToken(input: CreateApiTokenInput): Promise<ApiTokenRecord>;
  findApiTokenByHash(tokenHash: string): Promise<ApiTokenRecord | null>;
  touchApiToken(id: string): Promise<ApiTokenRecord | null>;
  listWebhooks(workspaceId: string): Promise<WebhookRecord[]>;
  listWebhookDeliveries(
    workspaceId: string,
    webhookId?: string
  ): Promise<WebhookDeliveryRecord[]>;
  createWebhook(input: CreateWebhookInput): Promise<WebhookRecord>;
  createWebhookDelivery(input: CreateWebhookDeliveryInput): Promise<WebhookDeliveryRecord>;
  updateWebhookDelivery(input: UpdateWebhookDeliveryInput): Promise<WebhookDeliveryRecord | null>;
  listAiGenerations(workspaceId: string): Promise<AiGenerationRecord[]>;
  createAiGeneration(input: CreateAiGenerationInput): Promise<AiGenerationRecord>;
};
