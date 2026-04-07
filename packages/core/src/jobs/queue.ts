import { randomUUID } from "node:crypto";
import net from "node:net";
import tls from "node:tls";

export type QueueJobKind = "webhook.deliver" | "webhook.retry" | "ai.generate";

export type QueueJobStatus = "queued" | "running" | "succeeded" | "failed";

export type QueueJobRecord<TPayload extends Record<string, unknown> = Record<string, unknown>> = {
  id: string;
  kind: QueueJobKind;
  payload: TPayload;
  status: QueueJobStatus;
  attempts: number;
  maxAttempts: number;
  runAt: string;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
};

export type QueueEnqueueInput<TPayload extends Record<string, unknown> = Record<string, unknown>> = {
  kind: QueueJobKind;
  payload: TPayload;
  runAt?: Date;
  maxAttempts?: number;
};

export type JobQueue = {
  enqueue<TPayload extends Record<string, unknown>>(
    input: QueueEnqueueInput<TPayload>
  ): Promise<QueueJobRecord<TPayload>>;
  claimDueJobs(now?: Date, limit?: number): Promise<QueueJobRecord[]>;
  completeJob(jobId: string): Promise<QueueJobRecord | undefined>;
  failJob(jobId: string, error: string, nextRunAt?: Date): Promise<QueueJobRecord | undefined>;
  listJobs(): Promise<QueueJobRecord[]>;
};

const DEFAULT_MAX_ATTEMPTS = 3;

function nowIso(now = new Date()) {
  return now.toISOString();
}

function toMillis(value: Date | string) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function createJobRecord<TPayload extends Record<string, unknown>>(
  input: QueueEnqueueInput<TPayload>,
  now = new Date()
): QueueJobRecord<TPayload> {
  return {
    id: randomUUID(),
    kind: input.kind,
    payload: input.payload,
    status: "queued",
    attempts: 1,
    maxAttempts: input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
    runAt: nowIso(input.runAt ?? now),
    createdAt: nowIso(now),
    updatedAt: nowIso(now)
  };
}

function cloneJob(job: QueueJobRecord): QueueJobRecord {
  return JSON.parse(JSON.stringify(job)) as QueueJobRecord;
}

export function createMemoryJobQueue(seedJobs: QueueJobRecord[] = []): JobQueue {
  const jobs = new Map<string, QueueJobRecord>();
  const schedule: string[] = [];

  for (const job of seedJobs) {
    jobs.set(job.id, cloneJob(job));
    schedule.push(job.id);
  }

  function upsertScheduled(jobId: string) {
    if (!schedule.includes(jobId)) {
      schedule.push(jobId);
    }
  }

  return {
    async enqueue<TPayload extends Record<string, unknown>>(input: QueueEnqueueInput<TPayload>) {
      const job = createJobRecord(input);
      jobs.set(job.id, cloneJob(job));
      upsertScheduled(job.id);
      return cloneJob(job) as QueueJobRecord<TPayload>;
    },
    async claimDueJobs(now = new Date(), limit = 25) {
      const dueJobs = schedule
        .map((jobId) => jobs.get(jobId))
        .filter((job): job is QueueJobRecord => Boolean(job))
        .filter((job) => job.status === "queued" && toMillis(job.runAt) <= now.getTime())
        .slice(0, limit);

      for (const job of dueJobs) {
        job.status = "running";
        job.updatedAt = nowIso(now);
        jobs.set(job.id, cloneJob(job));
      }

      return dueJobs.map((job) => cloneJob(job));
    },
    async completeJob(jobId) {
      const job = jobs.get(jobId);

      if (!job) {
        return undefined;
      }

      job.status = "succeeded";
      job.updatedAt = nowIso();
      jobs.set(job.id, cloneJob(job));
      return cloneJob(job);
    },
    async failJob(jobId, error, nextRunAt) {
      const job = jobs.get(jobId);

      if (!job) {
        return undefined;
      }

      job.lastError = error;
      job.updatedAt = nowIso();

      if (nextRunAt) {
        job.status = "queued";
        job.attempts += 1;
        job.runAt = nowIso(nextRunAt);
      } else {
        job.status = "failed";
      }

      jobs.set(job.id, cloneJob(job));
      upsertScheduled(job.id);
      return cloneJob(job);
    },
    async listJobs() {
      return Array.from(jobs.values()).map((job) => cloneJob(job));
    }
  };
}

type RedisReply =
  | null
  | string
  | number
  | RedisReply[];

class RedisConnection {
  private socket: net.Socket | tls.TLSSocket | null = null;
  private buffer: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  private pending: Array<{
    resolve: (value: RedisReply) => void;
    reject: (error: Error) => void;
  }> = [];

  constructor(private readonly url: URL) {}

  private async connect() {
    if (this.socket) {
      return;
    }

    const connectOptions = {
      host: this.url.hostname,
      port: Number(this.url.port || (this.url.protocol === "rediss:" ? 6380 : 6379))
    };

    this.socket =
      this.url.protocol === "rediss:"
        ? tls.connect(connectOptions)
        : net.connect(connectOptions);

    this.socket.on("data", (chunk) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.flush();
    });
    this.socket.on("error", (error) => this.rejectAll(error));

    await new Promise<void>((resolve, reject) => {
      this.socket?.once("connect", resolve);
      this.socket?.once("error", reject);
    });

    if (this.url.password) {
      await this.call("AUTH", this.url.password);
    }

    const db = Number(this.url.pathname.replace(/^\//, ""));
    if (Number.isInteger(db) && db > 0) {
      await this.call("SELECT", String(db));
    }
  }

  private rejectAll(error: Error) {
    while (this.pending.length > 0) {
      this.pending.shift()?.reject(error);
    }
  }

  private flush() {
    while (true) {
      const parsed = this.parseReply(this.buffer);
      if (!parsed) {
        return;
      }

      const { value, rest } = parsed;
      this.buffer = rest;
      this.pending.shift()?.resolve(value);
    }
  }

  private parseReply(
    buffer: Buffer<ArrayBufferLike>
  ): { value: RedisReply; rest: Buffer<ArrayBufferLike> } | null {
    if (buffer.length === 0) {
      return null;
    }

    const prefix = buffer.subarray(0, 1).toString();

    const readLine = (start: number) => {
      const end = buffer.indexOf("\r\n", start);
      if (end === -1) {
        return null;
      }
      return {
        line: buffer.subarray(start, end).toString(),
        rest: buffer.subarray(end + 2)
      };
    };

    if (prefix === "+") {
      const line = readLine(1);
      return line ? { value: line.line, rest: line.rest } : null;
    }

    if (prefix === "-") {
      const line = readLine(1);
      if (!line) {
        return null;
      }
      throw new Error(line.line);
    }

    if (prefix === ":") {
      const line = readLine(1);
      return line ? { value: Number(line.line), rest: line.rest } : null;
    }

    if (prefix === "$") {
      const line = readLine(1);
      if (!line) {
        return null;
      }
      const length = Number(line.line);
      if (length === -1) {
        return { value: null, rest: line.rest };
      }
      if (line.rest.length < length + 2) {
        return null;
      }
      const value = line.rest.subarray(0, length).toString();
      return { value, rest: line.rest.subarray(length + 2) };
    }

    if (prefix === "*") {
      const line = readLine(1);
      if (!line) {
        return null;
      }
      const count = Number(line.line);
      if (count === -1) {
        return { value: null, rest: line.rest };
      }
      let rest = line.rest;
      const values: RedisReply[] = [];
      for (let index = 0; index < count; index += 1) {
        const parsed = this.parseReply(rest);
        if (!parsed) {
          return null;
        }
        values.push(parsed.value);
        rest = parsed.rest;
      }
      return { value: values, rest };
    }

    return null;
  }

  async call(...args: string[]) {
    await this.connect();

    const payload =
      `*${args.length}\r\n` +
      args
        .map((arg) => `$${Buffer.byteLength(arg)}\r\n${arg}\r\n`)
        .join("");

    const reply = new Promise<RedisReply>((resolve, reject) => {
      this.pending.push({ resolve, reject });
    });

    this.socket?.write(payload);
    return reply;
  }
}

function parseJsonJob(job: string | null): QueueJobRecord | undefined {
  if (!job) {
    return undefined;
  }

  return JSON.parse(job) as QueueJobRecord;
}

export function createRedisJobQueue(redisUrl: string): JobQueue {
  const connection = new RedisConnection(new URL(redisUrl));
  const jobsKey = "west-ai-cms:jobs";
  const scheduleKey = "west-ai-cms:scheduled";
  const jobKey = (id: string) => `west-ai-cms:job:${id}`;

  return {
    async enqueue(input) {
      const job = createJobRecord(input);
      await connection.call("SADD", jobsKey, job.id);
      await connection.call("SET", jobKey(job.id), JSON.stringify(job));
      await connection.call("ZADD", scheduleKey, String(toMillis(job.runAt)), job.id);
      return job;
    },
    async claimDueJobs(now = new Date(), limit = 25) {
      const ids = (await connection.call(
        "ZRANGEBYSCORE",
        scheduleKey,
        "-inf",
        String(now.getTime()),
        "LIMIT",
        "0",
        String(limit)
      )) as string[] | null;

      if (!ids || ids.length === 0) {
        return [];
      }

      const jobs: QueueJobRecord[] = [];
      for (const id of ids) {
        await connection.call("ZREM", scheduleKey, id);
        const job = parseJsonJob((await connection.call("GET", jobKey(id))) as string | null);
        if (!job || job.status !== "queued") {
          continue;
        }

        job.status = "running";
        job.updatedAt = nowIso(now);
        await connection.call("SET", jobKey(id), JSON.stringify(job));
        jobs.push(job);
      }

      return jobs;
    },
    async completeJob(jobId) {
      const job = parseJsonJob((await connection.call("GET", jobKey(jobId))) as string | null);
      if (!job) {
        return undefined;
      }

      job.status = "succeeded";
      job.updatedAt = nowIso();
      await connection.call("SET", jobKey(jobId), JSON.stringify(job));
      return job;
    },
    async failJob(jobId, error, nextRunAt) {
      const job = parseJsonJob((await connection.call("GET", jobKey(jobId))) as string | null);
      if (!job) {
        return undefined;
      }

      job.lastError = error;
      job.updatedAt = nowIso();

      if (nextRunAt) {
        job.status = "queued";
        job.attempts += 1;
        job.runAt = nowIso(nextRunAt);
        await connection.call("SET", jobKey(jobId), JSON.stringify(job));
        await connection.call("ZADD", scheduleKey, String(toMillis(nextRunAt)), jobId);
      } else {
        job.status = "failed";
        await connection.call("SET", jobKey(jobId), JSON.stringify(job));
      }

      return job;
    },
    async listJobs() {
      const ids = (await connection.call("SMEMBERS", jobsKey)) as string[] | null;
      if (!ids || ids.length === 0) {
        return [];
      }

      const jobs: QueueJobRecord[] = [];
      for (const id of ids) {
        const job = parseJsonJob((await connection.call("GET", jobKey(id))) as string | null);
        if (job) {
          jobs.push(job);
        }
      }

      return jobs;
    }
  };
}

export function createConfiguredJobQueue(env: NodeJS.ProcessEnv = process.env) {
  if (env.REDIS_URL) {
    return createRedisJobQueue(env.REDIS_URL);
  }

  return createMemoryJobQueue();
}
