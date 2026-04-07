import { z } from "zod";

export const entryValuesSchema = z.record(z.string(), z.unknown());

export const createEntryInputSchema = z.object({
  workspaceId: z.string().min(1),
  contentTypeSlug: z.string().min(1),
  slug: z.string().optional(),
  title: z.string().optional(),
  values: entryValuesSchema
});
