import { createMemoryJobQueue } from "../src/jobs/queue";

describe("createMemoryJobQueue", () => {
  it("keeps scheduled jobs hidden until they are due", async () => {
    const queue = createMemoryJobQueue();

    await queue.enqueue({
      kind: "webhook.retry",
      payload: {
        deliveryId: "delivery_1"
      },
      runAt: new Date("2026-04-07T00:00:05.000Z")
    });

    expect(await queue.claimDueJobs(new Date("2026-04-07T00:00:01.000Z"))).toEqual([]);

    const dueJobs = await queue.claimDueJobs(new Date("2026-04-07T00:00:06.000Z"));

    expect(dueJobs).toHaveLength(1);
    expect(dueJobs[0]?.kind).toBe("webhook.retry");
  });
});
