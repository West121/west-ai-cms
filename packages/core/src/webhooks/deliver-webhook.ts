import { createHmac } from "node:crypto";
import { getNextRetryDelayMs } from "./retry-policy";

export type WebhookLike = {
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

export type WebhookDeliveryLike = {
  id: string;
  workspaceId: string;
  webhookId: string;
  eventName: string;
  payload: Record<string, unknown>;
  attempt: number;
  status: string;
  nextRetryAt?: string;
  responseStatus?: number;
  responseBody?: string;
  deliveredAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type DeliverWebhookInput = {
  webhook: WebhookLike;
  delivery: WebhookDeliveryLike;
  fetchImpl?: typeof fetch;
  now?: Date;
  maxAttempts?: number;
};

export function signWebhookPayload(secret: string, payload: Record<string, unknown>) {
  return `sha256=${createHmac("sha256", secret)
    .update(JSON.stringify(payload))
    .digest("hex")}`;
}

export async function deliverWebhook(input: DeliverWebhookInput) {
  const now = input.now ?? new Date();
  const fetchImpl = input.fetchImpl ?? fetch;
  const maxAttempts = input.maxAttempts ?? 3;
  const body = JSON.stringify(input.delivery.payload);
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-west-ai-cms-event": input.delivery.eventName,
    "x-west-ai-cms-delivery-id": input.delivery.id,
    "x-west-ai-cms-attempt": String(input.delivery.attempt)
  };

  if (input.webhook.secret) {
    headers["x-west-ai-cms-signature"] = signWebhookPayload(
      input.webhook.secret,
      input.delivery.payload
    );
  }

  let response: Response;

  try {
    response = await fetchImpl(input.webhook.targetUrl, {
      method: "POST",
      headers,
      body
    });
  } catch (error) {
    const retryDelayMs = getNextRetryDelayMs(input.delivery.attempt);
    const nextAttempt = input.delivery.attempt + 1;

    if (nextAttempt > maxAttempts) {
      return {
        ...input.delivery,
        attempt: nextAttempt,
        status: "failed",
        responseBody: error instanceof Error ? error.message : "Webhook delivery failed"
      };
    }

    return {
      ...input.delivery,
      attempt: nextAttempt,
      status: "retrying",
      responseBody: error instanceof Error ? error.message : "Webhook delivery failed",
      nextRetryAt: new Date(now.getTime() + retryDelayMs).toISOString()
    };
  }

  if (response.ok) {
    return {
      ...input.delivery,
      status: "delivered",
      responseStatus: response.status,
      responseBody: await response.text(),
      deliveredAt: now.toISOString()
    };
  }

  const responseBody = await response.text().catch(() => "");
  const retryDelayMs = getNextRetryDelayMs(input.delivery.attempt);
  const nextAttempt = input.delivery.attempt + 1;

  if (nextAttempt > maxAttempts) {
    return {
      ...input.delivery,
      attempt: nextAttempt,
      status: "failed",
      responseStatus: response.status,
      responseBody
    };
  }

  return {
    ...input.delivery,
    attempt: nextAttempt,
    status: nextAttempt <= maxAttempts ? "retrying" : "failed",
    responseStatus: response.status,
    responseBody,
    nextRetryAt:
      nextAttempt <= maxAttempts
        ? new Date(now.getTime() + retryDelayMs).toISOString()
        : undefined
  };
}
