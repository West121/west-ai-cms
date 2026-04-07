import { getNextRetryDelayMs } from "./retry-policy";

export type WebhookDeliveryInput = {
  webhookId: string;
  eventName: string;
  payload: Record<string, unknown>;
  attempt?: number;
};

export function buildWebhookDelivery(input: WebhookDeliveryInput) {
  const attempt = input.attempt ?? 1;

  return {
    webhookId: input.webhookId,
    eventName: input.eventName,
    payload: input.payload,
    attempt,
    nextRetryDelayMs: getNextRetryDelayMs(attempt)
  };
}
