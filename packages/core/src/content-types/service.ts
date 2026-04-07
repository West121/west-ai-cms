import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  createContentTypeInputSchema,
  type contentFieldInputSchema
} from "./create-content-type";

type ContentFieldInput = z.input<typeof contentFieldInputSchema>;
type ContentTypeInput = z.input<typeof createContentTypeInputSchema>;

export type ContentTypeRecord = ContentTypeInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type ContentTypeRepository = {
  create(input: ContentTypeRecord): Promise<ContentTypeRecord> | ContentTypeRecord;
  listByWorkspace(workspaceId: string): ContentTypeRecord[];
};

export function createInMemoryContentTypeRepository(): ContentTypeRepository {
  const records: ContentTypeRecord[] = [];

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

function normalizeFields(fields: ContentFieldInput[]) {
  return fields.map((field) => ({
    ...field,
    required: field.required ?? false,
    localized: field.localized ?? false,
    aiEnabled: field.aiEnabled ?? false
  }));
}

export async function createContentTypeRecord(
  input: ContentTypeInput,
  repository: ContentTypeRepository
) {
  const parsed = createContentTypeInputSchema.parse(input);
  const now = new Date().toISOString();

  return repository.create({
    ...parsed,
    id: randomUUID(),
    fields: normalizeFields(parsed.fields),
    createdAt: now,
    updatedAt: now
  });
}
