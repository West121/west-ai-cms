import type { z } from "zod";
import type { createContentTypeInputSchema } from "../content-types/create-content-type";
import type { createEntryInputSchema } from "../entries/create-entry";

export type ContentTypeInput = z.input<typeof createContentTypeInputSchema>;
export type EntryInput = z.input<typeof createEntryInputSchema>;

export type ContentFieldRecord = {
  id: string;
  name: string;
  slug: string;
  type: string;
  required: boolean;
  localized: boolean;
  aiEnabled: boolean;
};

export type ContentTypeRecord = {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description?: string;
  supportsDraftPublish: boolean;
  isSystem: boolean;
  fields: ContentFieldRecord[];
  createdAt: string;
  updatedAt: string;
};

export type EntryValues = Record<string, unknown>;

export type EntryState = "draft" | "in_review" | "approved" | "published" | "archived";

export type EntryRevisionRecord = {
  id: string;
  revisionNumber: number;
  state: EntryState;
  data: EntryValues;
  createdAt: string;
  updatedAt: string;
};

export type EntryRecord = {
  id: string;
  workspaceId: string;
  contentTypeId: string;
  contentTypeSlug: string;
  slug?: string;
  title?: string;
  values: EntryValues;
  createdAt: string;
  updatedAt: string;
  currentRevision: EntryRevisionRecord;
  publishedAt?: string;
};

export type UpdateEntryInput = {
  workspaceId: string;
  entryId: string;
  slug?: string;
  title?: string;
  values: EntryValues;
  actorId?: string;
};

export type TransitionEntryInput = {
  workspaceId: string;
  entryId: string;
  action:
    | "submit_review"
    | "approve"
    | "reject"
    | "publish"
    | "archive"
    | "restore";
};

export type PublishedPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
};

export type PublishedPage = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt: string;
};

export type PublishedNavigation = {
  key: string;
  label: string;
  items: Array<{
    href: string;
    label: string;
  }>;
};

export type PreviewEntry = {
  id: string;
  slug?: string;
  title?: string;
  body?: string;
  status: EntryState;
  type: string;
  values: EntryValues;
};

export type MediaAssetRecord = {
  id: string;
  workspaceId: string;
  filename: string;
  storageKey: string;
  url: string;
  mimeType: string;
  size: number;
  title?: string;
  altText?: string;
  createdAt: string;
  updatedAt: string;
};

export type WebhookRecord = {
  id: string;
  workspaceId: string;
  name: string;
  eventName: string;
  targetUrl: string;
  secret?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type WebhookDeliveryRecord = {
  id: string;
  workspaceId: string;
  webhookId: string;
  eventName: string;
  payload: Record<string, unknown>;
  attempt: number;
  status: string;
  nextRetryAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type AiGenerationKind = "field" | "draft" | "quality_check";

export type AiGenerationRecord = {
  id: string;
  workspaceId: string;
  entryId?: string;
  kind: AiGenerationKind;
  fieldName?: string;
  provider: string;
  prompt?: string;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  accepted: boolean;
  createdAt: string;
  updatedAt: string;
};
