import { randomUUID } from "node:crypto";
import { createEntryInputSchema } from "./create-entry";

type EntryInput = typeof createEntryInputSchema._output;

export type EntryRecord = EntryInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
  revision: {
    id: string;
    revisionNumber: number;
    state: "draft";
    createdAt: string;
    values: EntryInput["values"];
  };
};

export type EntryRepository = {
  create(input: EntryRecord): Promise<EntryRecord> | EntryRecord;
  listByWorkspace(workspaceId: string): EntryRecord[];
};

export function createInMemoryEntryRepository(): EntryRepository {
  const records: EntryRecord[] = [];

  return {
    create(input) {
      records.push(input);
      return input;
    },
    listByWorkspace(workspaceId) {
      return records.filter((record) => record.workspaceId === workspaceId);
    }
  };
}

export async function createEntryRecord(
  input: EntryInput,
  repository: EntryRepository
) {
  const parsed = createEntryInputSchema.parse(input);
  const now = new Date().toISOString();

  return repository.create({
    ...parsed,
    id: randomUUID(),
    createdAt: now,
    updatedAt: now,
    revision: {
      id: randomUUID(),
      revisionNumber: 1,
      state: "draft",
      createdAt: now,
      values: parsed.values
    }
  });
}
