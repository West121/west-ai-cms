import { createHash, createHmac, randomUUID } from "node:crypto";
import type { MediaStorageAdapter, MediaStorageUploadInput } from "./storage-adapter";

export type MediaStorageUploadResult = {
  storageKey: string;
  url: string;
  size: number;
};

export type S3StorageConfig = {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  publicBaseUrl?: string;
};

function sha256Hex(value: string | Uint8Array) {
  const hash = createHash("sha256");
  hash.update(value);
  return hash.digest("hex");
}

function hmac(key: Buffer | string, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

function toAmzDate(now: Date) {
  const iso = now.toISOString().replace(/[-:]/g, "");
  return `${iso.slice(0, 15)}Z`;
}

function toDateStamp(now: Date) {
  return now.toISOString().slice(0, 10).replace(/-/g, "");
}

function buildSigningKey(secretAccessKey: string, dateStamp: string, region: string) {
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, "s3");
  return hmac(kService, "aws4_request");
}

function encodePath(path: string) {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildStorageKey(workspaceId: string, filename: string) {
  const safeFilename = filename.trim().replace(/\s+/g, "-");
  return `${workspaceId}/${randomUUID()}-${safeFilename}`;
}

export function createS3StorageAdapter(config: S3StorageConfig): MediaStorageAdapter {
  return {
    async upload(input: MediaStorageUploadInput) {
      const key = buildStorageKey(input.workspaceId, input.filename);
      const body = new Uint8Array(await input.file.arrayBuffer());
      const now = new Date();
      const amzDate = toAmzDate(now);
      const dateStamp = toDateStamp(now);
      const host = new URL(config.endpoint).host;
      const canonicalUri = `/${config.bucket}/${encodePath(key)}`;
      const payloadHash = sha256Hex(body);
      const canonicalHeaders = [
        `content-type:${input.mimeType}`,
        `host:${host}`,
        `x-amz-content-sha256:${payloadHash}`,
        `x-amz-date:${amzDate}`
      ].join("\n");
      const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
      const canonicalRequest = [
        "PUT",
        canonicalUri,
        "",
        canonicalHeaders + "\n",
        signedHeaders,
        payloadHash
      ].join("\n");
      const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
      const stringToSign = [
        "AWS4-HMAC-SHA256",
        amzDate,
        credentialScope,
        sha256Hex(canonicalRequest)
      ].join("\n");
      const signingKey = buildSigningKey(
        config.secretAccessKey,
        dateStamp,
        config.region
      );
      const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
      const authorization = [
        "AWS4-HMAC-SHA256",
        `Credential=${config.accessKeyId}/${credentialScope}`,
        `SignedHeaders=${signedHeaders}`,
        `Signature=${signature}`
      ].join(", ");
      const url = new URL(canonicalUri, config.endpoint).toString();

      const response = await fetch(url, {
        method: "PUT",
        headers: {
          "content-type": input.mimeType,
          "x-amz-content-sha256": payloadHash,
          "x-amz-date": amzDate,
          Authorization: authorization
        },
        body
      });

      if (!response.ok) {
        throw new Error(`Failed to upload media asset to S3: ${response.status}`);
      }

      return {
        storageKey: key,
        url: config.publicBaseUrl
          ? `${config.publicBaseUrl.replace(/\/$/, "")}/${encodePath(key)}`
          : new URL(canonicalUri, config.endpoint).toString(),
        size: input.size
      };
    }
  };
}
