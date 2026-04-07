import { randomUUID } from "node:crypto";
import type { MediaStorageUploadResult } from "./s3-storage";
import { createS3StorageAdapter } from "./s3-storage";

export type MediaStorageUploadInput = {
  workspaceId: string;
  filename: string;
  mimeType: string;
  size: number;
  file: Blob;
};

export type MediaStorageAdapter = {
  upload(input: MediaStorageUploadInput): Promise<MediaStorageUploadResult>;
};

export type MemoryMediaStorageAdapter = MediaStorageAdapter & {
  uploads: Map<
    string,
    {
      filename: string;
      mimeType: string;
      size: number;
      body: Uint8Array;
    }
  >;
};

export function buildMediaStorageKey(workspaceId: string, filename: string) {
  const safeFilename = filename.trim().replace(/\s+/g, "-");
  return `${workspaceId}/${randomUUID()}-${safeFilename}`;
}

export function createMemoryMediaStorageAdapter(input?: {
  publicBaseUrl?: string;
}): MemoryMediaStorageAdapter {
  const uploads = new Map<
    string,
    {
      filename: string;
      mimeType: string;
      size: number;
      body: Uint8Array;
    }
  >();
  const publicBaseUrl = input?.publicBaseUrl ?? "http://localhost/media";

  return {
    uploads,
    async upload(uploadInput) {
      const storageKey = buildMediaStorageKey(
        uploadInput.workspaceId,
        uploadInput.filename
      );
      const body = new Uint8Array(await uploadInput.file.arrayBuffer());

      uploads.set(storageKey, {
        filename: uploadInput.filename,
        mimeType: uploadInput.mimeType,
        size: uploadInput.size,
        body
      });

      return {
        storageKey,
        url: `${publicBaseUrl.replace(/\/$/, "")}/${storageKey}`,
        size: uploadInput.size
      };
    }
  };
}

export function createConfiguredMediaStorageAdapter(env: NodeJS.ProcessEnv = process.env) {
  const driver = env.MEDIA_STORAGE_DRIVER;

  if (driver === "memory") {
    return createMemoryMediaStorageAdapter({
      publicBaseUrl: env.MEDIA_PUBLIC_BASE_URL
    });
  }

  if (driver === "s3" || !driver) {
    const endpoint = env.S3_ENDPOINT;
    const bucket = env.S3_BUCKET;
    const accessKeyId = env.S3_ACCESS_KEY_ID;
    const secretAccessKey = env.S3_SECRET_ACCESS_KEY;
    const region = env.S3_REGION ?? "us-east-1";

    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "S3 storage is not configured. Set MEDIA_STORAGE_DRIVER=memory for tests/dev or provide S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY."
      );
    }

    return createS3StorageAdapter({
      endpoint,
      bucket,
      accessKeyId,
      secretAccessKey,
      region,
      publicBaseUrl: env.S3_PUBLIC_BASE_URL
    });
  }

  throw new Error(`Unsupported MEDIA_STORAGE_DRIVER: ${driver}`);
}
