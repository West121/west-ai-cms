import { createDefaultAiProvider } from "@west-ai-cms/ai/index";
import {
  createInMemoryCmsRepository,
  createPrismaCmsRepository,
  type CmsRepository
} from "@west-ai-cms/core/index";
import { createConfiguredJobQueue, createConfiguredMediaStorageAdapter, type JobQueue, type MediaStorageAdapter } from "@west-ai-cms/core/index";

let repository: CmsRepository | null = null;
let mediaStorage: MediaStorageAdapter | null = null;
let jobQueue: JobQueue | null = null;
let mediaStorageCacheKey: string | null = null;
let jobQueueCacheKey: string | null = null;

function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL);
}

export function getCmsRepository(): CmsRepository {
  if (repository) {
    return repository;
  }

  repository = hasDatabaseUrl()
    ? createPrismaCmsRepository()
    : createInMemoryCmsRepository(true);

  return repository;
}

export function getAiProvider() {
  return createDefaultAiProvider();
}

export function getMediaStorage() {
  const nextCacheKey = [
    process.env.MEDIA_STORAGE_DRIVER ?? "",
    process.env.MEDIA_PUBLIC_BASE_URL ?? "",
    process.env.S3_ENDPOINT ?? "",
    process.env.S3_BUCKET ?? "",
    process.env.S3_PUBLIC_BASE_URL ?? ""
  ].join("|");

  if (mediaStorage && mediaStorageCacheKey === nextCacheKey) {
    return mediaStorage;
  }

  mediaStorage = createConfiguredMediaStorageAdapter();
  mediaStorageCacheKey = nextCacheKey;
  return mediaStorage;
}

export function getJobQueue() {
  const nextCacheKey = [
    process.env.REDIS_URL ?? "",
    process.env.NODE_ENV ?? ""
  ].join("|");

  if (jobQueue && jobQueueCacheKey === nextCacheKey) {
    return jobQueue;
  }

  jobQueue = createConfiguredJobQueue();
  jobQueueCacheKey = nextCacheKey;
  return jobQueue;
}
