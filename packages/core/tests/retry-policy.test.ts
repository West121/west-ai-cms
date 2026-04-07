import { getNextRetryDelayMs } from "../src/webhooks/retry-policy";

describe("getNextRetryDelayMs", () => {
  it("uses capped exponential backoff for webhook retries", () => {
    expect(getNextRetryDelayMs(1)).toBe(1000);
    expect(getNextRetryDelayMs(3)).toBe(4000);
    expect(getNextRetryDelayMs(10)).toBe(30000);
  });
});
