import { createHmac, timingSafeEqual } from "node:crypto";

export type PreviewTokenPayload = {
  workspaceSlug: string;
  entryId: string;
  expiresAt: string;
};

export type CreatePreviewTokenInput = {
  workspaceSlug: string;
  entryId: string;
  expiresInSeconds?: number;
  now?: Date;
};

function encodeBase64Url(input: string) {
  return Buffer.from(input).toString("base64url");
}

function decodeBase64Url(input: string) {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPreviewToken(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeCompare(left: string, right: string) {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function createPreviewToken(
  input: CreatePreviewTokenInput,
  secret: string
) {
  if (!secret) {
    throw new Error("Preview token secret is required.");
  }

  const now = input.now ?? new Date();
  const expiresAt = new Date(
    now.getTime() + (input.expiresInSeconds ?? 60 * 15) * 1000
  ).toISOString();
  const payload: PreviewTokenPayload = {
    workspaceSlug: input.workspaceSlug,
    entryId: input.entryId,
    expiresAt
  };
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = signPreviewToken(encodedPayload, secret);

  return `${encodedPayload}.${signature}`;
}

export function verifyPreviewToken(
  token: string,
  secret: string,
  now = new Date()
) {
  if (!token || !secret) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = signPreviewToken(encodedPayload, secret);

  if (!safeCompare(signature, expectedSignature)) {
    return null;
  }

  try {
    const payload = JSON.parse(decodeBase64Url(encodedPayload)) as PreviewTokenPayload;

    if (
      !payload ||
      typeof payload.workspaceSlug !== "string" ||
      typeof payload.entryId !== "string" ||
      typeof payload.expiresAt !== "string"
    ) {
      return null;
    }

    const expiresAt = Date.parse(payload.expiresAt);

    if (Number.isNaN(expiresAt) || expiresAt <= now.getTime()) {
      return null;
    }

    return {
      workspaceSlug: payload.workspaceSlug,
      entryId: payload.entryId
    };
  } catch {
    return null;
  }
}
