import { z } from "zod";
import { fieldTypes } from "./types";

export const contentFieldInputSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  type: z.enum(fieldTypes),
  required: z.boolean().optional(),
  localized: z.boolean().optional(),
  aiEnabled: z.boolean().optional()
});

export const createContentTypeInputSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  supportsDraftPublish: z.boolean().default(true),
  isSystem: z.boolean().default(false),
  fields: z.array(contentFieldInputSchema).default([])
});
